import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { unzipSync } from 'fflate'
import { exportScript } from '../preview/archive.js'
import { openPlayground } from './playground.js'
import { installSourcePackages } from './package-fixtures.js'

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

function runExport(project, code, folder, expected) {
  const archive = exportScript(project, code)
  assert.equal(archive.filename, 'main-ahk.zip')
  for (const [name, content] of Object.entries(unzipSync(archive.bytes))) {
    const destination = join(folder, name)
    mkdirSync(dirname(destination), { recursive: true })
    writeFileSync(destination, content)
  }
  const script = join(folder, project.entry.replace(/\.ts$/, '.ahk'))
  const result = spawnSync(interpreter, ['/ErrorStdOut=UTF-8', script], {
    cwd: folder, encoding: 'utf8', timeout: 10_000, windowsHide: true,
  })
  assert.equal(result.status, 0, [result.error?.message, result.stderr].filter(Boolean).join('\n'))
  assert.equal(result.stdout.replace(/\r\n/g, '\n'), expected)
}

const directory = mkdtempSync(join(tmpdir(), 'type-ahk-preview-export-'))
try {
  runExport(project, generated.code, directory, '窗口 offline')
  console.log('PASS playground export runs its UTF-8 AHK library on Windows')

  const installed = join(directory, 'installed')
  const { entry, expected } = installSourcePackages(installed)
  const snapshotPath = join(directory, 'installed.preview.json')
  const build = spawnSync(process.execPath, [
    fileURLToPath(new URL('../dist/cli.js', import.meta.url)),
    entry, '--preview-project', '-o', snapshotPath,
  ], { encoding: 'utf8' })
  assert.equal(build.status, 0, build.stderr)
  const snapshot = JSON.parse(readFileSync(snapshotPath, 'utf8'))
  rmSync(installed, { recursive: true, force: true })
  const output = compile(snapshot)
  assert.equal(output.ok, true, JSON.stringify(output))
  runExport(snapshot, output.code, join(directory, 'relocated'), expected)
  console.log('PASS offline export from pnpm-installed project after removing its sources')
} finally {
  rmSync(directory, { recursive: true, force: true })
}
