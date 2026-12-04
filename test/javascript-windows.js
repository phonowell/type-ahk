import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, cpSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { installJavaScriptPackages } from './javascript-packages.js'
import { pnpm } from './source-packages.js'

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

function verifyDeployment(entry, expected, label) {
  const project = dirname(entry)
  copyFileSync(TYPE_AHK_JS_DLL, join(project, 'type-ahk-js.dll'))
  const script = join(project, 'compile.ahk')
  run(process.execPath, [cli, entry, '-o', script])
  assert.equal(run(AHK_EXE, ['/ErrorStdOut=UTF-8', script]), expected)
  console.log('PASS ' + label + ' in generated script')
  if (AHK2EXE) {
    const executable = join(project, 'compile.exe')
    run(process.execPath, [cli, entry, '--exe', '-o', executable], { timeout: 60_000 })
    const relocated = join(root, 'relocated ' + label + '.exe')
    renameSync(executable, relocated)
    rmSync(project, { recursive: true })
    const env = { ...process.env }
    delete env.TYPE_AHK_JS_DLL
    assert.equal(run(relocated, ['/ErrorStdOut=UTF-8'], { cwd: root, env }), expected)
    console.log('PASS ' + label + ' in relocated EXE')
  }
}

try {
  const fixture = installJavaScriptPackages(join(root, 'fixture'))
  verifyDeployment(fixture.entry, fixture.expected, 'JavaScript module state and exceptions')
  const project = join(root, 'registry')
  cpSync(fileURLToPath(new URL('./fixtures/registry-javascript/', import.meta.url)), project, { recursive: true })
  writeFileSync(join(project, 'package.json'), '{"private":true,"type":"module"}')
  pnpm(project, ['add', '--ignore-scripts', '--save-exact', '@noble/hashes@2.0.1', 'escape-string-regexp@5.0.0'])
  const expected = run(process.execPath, [
    '--input-type=module', '-e', "import { hashAndEscape } from './scenario.ts'; process.stdout.write(hashAndEscape())",
  ], { cwd: project })
  verifyDeployment(join(project, 'main.ts'), expected, 'registry packages and Uint8Array bridge')
} finally {
  rmSync(root, { recursive: true, force: true })
}
