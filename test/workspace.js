import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

const ahk = process.env.AHK_EXE
assert.ok(ahk, 'Set AHK_EXE to the AutoHotkey v2 executable.')
const temp = mkdtempSync(join(tmpdir(), 'type-ahk-workspace-'))
const fixtures = fileURLToPath(new URL('./fixtures/workspace/', import.meta.url))
const app = fileURLToPath(new URL('../examples/workspace/', import.meta.url))
const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url))
const errorOutput = '/ErrorStdOut=UTF-8'

async function exercise(command, args) {
  const env = { ...process.env, TYPE_AHK_TEST_TARGET: join(fixtures, 'target.ahk') }
  const launcher = spawn(command, args, { env, windowsHide: true })
  const closed = once(launcher, 'close')
  let stderr = ''
  launcher.stdout.resume()
  launcher.stderr.setEncoding('utf8').on('data', (text) => { stderr += text })
  try {
    await once(launcher, 'spawn')
    await delay(600)
    assert.equal(launcher.exitCode, null, stderr)
    const drive = spawnSync(ahk, [errorOutput, join(fixtures, 'drive.ahk'), String(launcher.pid)], {
      encoding: 'utf8', env, timeout: 25_000, windowsHide: true,
    })
    assert.equal(drive.status, 0, [drive.error?.message, drive.stdout, drive.stderr, stderr].filter(Boolean).join('\n'))
    assert.equal(drive.stdout.trim(), 'workspace launcher ok')
  } finally {
    launcher.kill()
    await closed
  }
}

try {
  for (const name of ['main.ts', 'palette.ahk', 'palette.d.ahk.ts', 'windows.ahk', 'windows.d.ahk.ts']) {
    copyFileSync(join(app, name), join(temp, name))
  }
  const script = join(temp, 'launch.ahk')
  const buildDefault = spawnSync(process.execPath, [cli, join(app, 'main.ts'), '-o', script], { encoding: 'utf8' })
  assert.equal(buildDefault.status, 0, buildDefault.stderr)
  for (const name of ['catalog.ts', 'fixture.ahk', 'fixture.d.ahk.ts']) {
    copyFileSync(join(fixtures, name), join(temp, name))
  }
  const build = spawnSync(process.execPath, [cli, join(temp, 'main.ts'), '-o', script], { encoding: 'utf8' })
  assert.equal(build.status, 0, build.stderr)
  await exercise(ahk, [errorOutput, script])
  console.log('PASS workspace launcher GUI and window layout')
} finally {
  rmSync(temp, { recursive: true, force: true })
}
