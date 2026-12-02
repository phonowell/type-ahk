import { PaletteAddResult, PaletteMatches, PaletteReportError } from './palette.ahk'
import { ArrangeWindow } from './windows.ahk'

export function findWorkspaces(query: string): void {
  if (PaletteMatches('Write Notepad File Explorer', query)) {
    PaletteAddResult('write', 'Write · Notepad + File Explorer')
  }
  if (PaletteMatches('Sketch Paint File Explorer', query)) {
    PaletteAddResult('sketch', 'Sketch · Paint + File Explorer')
  }
}

export function openWorkspace(id: string): void {
  if (id === 'write') {
    openApp('Notepad', 'notepad.exe', 'ahk_exe notepad.exe', 'left')
  } else if (id === 'sketch') {
    openApp('Paint', 'mspaint.exe', 'ahk_exe mspaint.exe', 'left')
  } else {
    return
  }
  openApp('File Explorer', 'explorer.exe', 'ahk_class CabinetWClass', 'right')
}

function openApp(label: string, command: string, selector: string, side: 'left' | 'right'): void {
  if (!ArrangeWindow(command, selector, side)) {
    PaletteReportError('Could not arrange ' + label + '.')
  }
}
