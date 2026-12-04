import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, renameSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { installJavaScriptPackages } from './javascript-packages.js'

const { AHK_EXE, AHK2EXE, TYPE_AHK_JS_DLL } = process.env
if (!TYPE_AHK_JS_DLL) process.exit(0)
assert.ok(AHK_EXE, 'Set AHK_EXE to run the JavaScript package fixture.')
const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url))
const root = mkdtempSync(join(tmpdir(), 'type-ahk-js-runtime-'))

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: 'utf8', timeout: 15_000, windowsHide: true, ...options })
  assert.equal(result.status, 0, [result.error?.message, result.stdout, result.stderr].filter(Boolean).join('\n'))
  return result.stdout.replace(/\r\n/g, '\n')
}

try {
  const { entry, expected } = installJavaScriptPackages(join(root, 'fixture'))
  const project = dirname(entry)
  copyFileSync(TYPE_AHK_JS_DLL, join(project, 'type-ahk-js.dll'))
  const script = join(project, 'compile.ahk')
  run(process.execPath, [cli, entry, '--js-packages', '-o', script])
  assert.equal(run(AHK_EXE, ['/ErrorStdOut=UTF-8', script]), expected)
  console.log('PASS JavaScript module state, data, and exceptions')
  if (AHK2EXE) {
    const executable = join(project, 'compile.exe')
    run(process.execPath, [cli, entry, '--js-packages', '--exe', '-o', executable], { timeout: 60_000 })
    const relocated = join(root, 'relocated JS consumer.exe')
    renameSync(executable, relocated)
    rmSync(join(root, 'fixture'), { recursive: true })
    const env = { ...process.env }
    delete env.TYPE_AHK_JS_DLL
    assert.equal(run(relocated, ['/ErrorStdOut=UTF-8'], { cwd: root, env }), expected)
    console.log('PASS relocated EXE with embedded JavaScript packages')
  }
} finally {
  rmSync(root, { recursive: true, force: true })
}
