import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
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

async function exercise(command, args, stock = false) {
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
    const exerciseArgs = [errorOutput, join(fixtures, 'drive.ahk'), String(launcher.pid)]
    if (stock) exerciseArgs.push('stock')
    const drive = spawnSync(ahk, exerciseArgs, {
      encoding: 'utf8', env, timeout: 25_000, windowsHide: true,
    })
    await delay(30)
    assert.equal(drive.status, 0, [drive.error?.message, drive.stdout, drive.stderr, stderr].filter(Boolean).join('\n'))
    if (stock) {
      assert.match(drive.stdout, /stock workspace ok/)
      console.log(drive.stdout.trim())
    } else {
      assert.equal(drive.stdout.trim(), 'workspace launcher ok')
    }
  } finally {
    launcher.kill()
    await closed
  }
}

async function testFixture() {
  const project = join(temp, 'source workspace')
  mkdirSync(project)
  for (const name of ['main.ts', 'catalog.ts', 'palette.ahk', 'palette.d.ahk.ts', 'windows.ahk', 'windows.d.ahk.ts']) {
    copyFileSync(join(app, name), join(project, name))
  }
  const script = join(project, 'launch.ahk')
  const entry = join(project, 'main.ts')
  const buildDefault = spawnSync(process.execPath, [cli, entry, '-o', script], { encoding: 'utf8' })
  assert.equal(buildDefault.status, 0, buildDefault.stderr)
  for (const name of ['catalog.ts', 'fixture.ahk', 'fixture.d.ahk.ts']) {
    copyFileSync(join(fixtures, name), join(project, name))
  }
  const build = spawnSync(process.execPath, [cli, entry, '-o', script], { encoding: 'utf8' })
  assert.equal(build.status, 0, build.stderr)
  await exercise(ahk, [errorOutput, script])
  console.log('PASS workspace launcher GUI and window layout')
  if (process.env.AHK2EXE) {
    const executable = join(project, 'workspace test.exe')
    writeFileSync(executable, 'previous executable')
    const broken = spawnSync(process.execPath, [cli, entry, '--exe', '-o', executable], {
      encoding: 'utf8', env: { ...process.env, AHK2EXE: process.execPath, AHK_EXE: ahk },
    })
    assert.equal(broken.status, 1, broken.stderr)
    assert.match(broken.stderr, /Ahk2Exe failed/)
    assert.equal(readFileSync(executable, 'utf8'), 'previous executable')

    const packed = spawnSync(process.execPath, [cli, entry, '--exe', '-o', executable], { encoding: 'utf8' })
    assert.equal(packed.status, 0, packed.stderr)
    const relocated = join(temp, 'relocated workspace.exe')
    renameSync(executable, relocated)
    rmSync(project, { recursive: true, force: true })
    await exercise(relocated, [errorOutput])
    console.log('PASS relocated standalone workspace executable')
  }
}

try {
  const stockExecutable = process.argv[2]
  if (stockExecutable) {
    await exercise(stockExecutable, [errorOutput], true)
    console.log('PASS default workspace opens and arranges Notepad and File Explorer')
  } else {
    await testFixture()
  }
} finally {
  rmSync(temp, { recursive: true, force: true })
}
