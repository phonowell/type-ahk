import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

export interface WindowsPackager {
  converter: string
  base: string
}

export function windowsPackager(): WindowsPackager {
  if (process.platform !== 'win32') {
    throw new Error('Executable packaging requires Windows.')
  }
  const { AHK2EXE, AHK_EXE } = process.env
  if (!AHK2EXE || !AHK_EXE) {
    throw new Error('Set AHK2EXE to Ahk2Exe.exe and AHK_EXE to the AutoHotkey v2 x64 executable.')
  }
  return { converter: resolve(AHK2EXE), base: resolve(AHK_EXE) }
}

export function packageExe({ converter, base }: WindowsPackager, script: string, output: string): void {
  const result = spawnSync(converter, [
    '/in', resolve(script), '/out', resolve(output), '/base', base, '/compress', '0', '/silent',
  ], { encoding: 'utf8', windowsHide: true, timeout: 45_000 })
  if (result.error) throw new Error(`Could not run Ahk2Exe: ${result.error.message}`)
  if (result.status !== 0 || !existsSync(output)) {
    const details = (result.stderr || result.stdout).trim()
    throw new Error(['Ahk2Exe failed to generate an executable.', details].filter(Boolean).join('\n'))
  }
}
