import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const { AHK_EXE, AHK2EXE } = process.env
if (!AHK2EXE) process.exit(0)
assert.ok(AHK_EXE, 'Set AHK_EXE to verify the generated configuration script.')
const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url))
const entry = fileURLToPath(new URL('../examples/workspace/config/main.ts', import.meta.url))
const temp = mkdtempSync(join(tmpdir(), 'type-ahk-workspace-config-'))

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: 'utf8', timeout: 60_000, windowsHide: true, ...options })
  assert.equal(result.status, 0, [result.error?.message, result.stdout, result.stderr].filter(Boolean).join('\n'))
  return result.stdout.replace(/\r\n/g, '\n')
}

try {
  const input = [
    { id: 'write', label: 'Write · Notepad', enabled: true },
    { id: 'hidden', label: 'Hidden', enabled: false },
    { id: 'sketch', label: 'Sketch · 画图', enabled: true },
  ]
  const expected = JSON.stringify([input[2], input[0]], null, 2) + '\n'
  const script = join(temp, 'workspace-config.ahk')
  run(process.execPath, [cli, entry, '-o', script])
  writeFileSync(join(temp, 'workspaces.json'), JSON.stringify(input))
  assert.equal(run(AHK_EXE, ['/ErrorStdOut=UTF-8', script]), 'sketch,write\n')
  assert.equal(readFileSync(join(temp, 'workspaces.json'), 'utf8'), expected)

  const output = join(temp, 'workspace-config.exe')
  run(process.execPath, [cli, entry, '--exe', '-o', output])
  const clean = join(temp, 'clean deployment')
  mkdirSync(clean)
  const exe = join(clean, 'workspace-config.exe')
  renameSync(output, exe)
  const config = join(clean, 'workspaces.json')
  writeFileSync(config, JSON.stringify(input))
  for (let runIndex = 0; runIndex < 2; runIndex++) {
    assert.equal(run(exe, ['/ErrorStdOut=UTF-8'], { cwd: temp }), 'sketch,write\n')
    assert.equal(readFileSync(config, 'utf8'), expected)
  }
  assert.deepEqual(readdirSync(clean).sort(), ['workspace-config.exe', 'workspaces.json'])
  console.log('PASS workspace configuration persistence in relocated EXE')
} finally {
  rmSync(temp, { recursive: true, force: true, maxRetries: 3 })
}
