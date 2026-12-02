import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { unzipSync } from 'fflate'
import { exportScript } from '../preview/archive.js'
import { openPlayground } from './playground.js'

const interpreter = process.env.AHK_EXE
assert.ok(interpreter, 'Set AHK_EXE to the AutoHotkey v2 executable.')
const { compile } = openPlayground()
const project = {
  entry: 'app/main.ts',
  files: {
    'app/main.ts': [
      'import { FileAppend } from "type-ahk/ahk"',
      'import { NativeMessage } from "../native/message.ahk"',
      'FileAppend(NativeMessage(), "*", "UTF-8-RAW")',
    ].join('\n'),
    'native/message.d.ahk.ts': 'export declare function NativeMessage(): string',
    'native/message.ahk': 'NativeMessage() {\n    return "窗口 offline"\n}\n',
  },
}
const generated = compile(project)
assert.equal(generated.ok, true, JSON.stringify(generated))
const archive = exportScript(project, generated.code)
assert.equal(archive.filename, 'main-ahk.zip')
const directory = mkdtempSync(join(tmpdir(), 'type-ahk-preview-export-'))
try {
  for (const [name, content] of Object.entries(unzipSync(archive.bytes))) {
    const destination = join(directory, name)
    mkdirSync(dirname(destination), { recursive: true })
    writeFileSync(destination, content)
  }
  const result = spawnSync(interpreter, ['/ErrorStdOut=UTF-8', join(directory, 'app', 'main.ahk')], {
    cwd: directory, encoding: 'utf8', timeout: 10_000, windowsHide: true,
  })
  assert.equal(result.status, 0, [result.error?.message, result.stderr].filter(Boolean).join('\n'))
  assert.equal(result.stdout, '窗口 offline')
  console.log('PASS playground export runs its UTF-8 AHK library on Windows')
} finally {
  rmSync(directory, { recursive: true, force: true })
}
