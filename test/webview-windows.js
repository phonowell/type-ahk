import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const { AHK_EXE, AHK2EXE } = process.env
assert.ok(AHK_EXE && AHK2EXE, 'Set AHK_EXE and AHK2EXE for Windows acceptance.')
const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url))
const directory = mkdtempSync(join(tmpdir(), 'type-ahk-webview-'))

function run(command, args, cwd = directory) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8', timeout: 90_000, windowsHide: true })
  assert.equal(result.status, 0, [result.error?.message, result.stdout, result.stderr].filter(Boolean).join('\n'))
  return result.stdout.replaceAll('\r\n', '\n')
}

try {
  const project = join(directory, 'project')
  cpSync(fileURLToPath(new URL('./fixtures/webview/', import.meta.url)), project, { recursive: true })
  const script = join(directory, 'standalone.ahk')
  const executable = join(directory, 'standalone.exe')
  run(process.execPath, [cli, join(project, 'main.ts'), '-o', script])
  run(process.execPath, [cli, join(project, 'main.ts'), '--exe', '-o', executable])
  rmSync(project, { recursive: true })
  assert.equal(run(AHK_EXE, ['/ErrorStdOut=UTF-8', script]), 'webview ok\n')
  const relocated = join(directory, 'empty folder')
  mkdirSync(relocated)
  const application = join(relocated, 'moved.exe')
  renameSync(executable, application)
  assert.equal(run(application, [], relocated), 'webview ok\n')
  console.log('PASS WebView window, page bridge, and relocated executable')
} finally {
  rmSync(directory, { force: true, recursive: true })
}
