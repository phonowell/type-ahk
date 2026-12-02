import { PaletteAddResult, PaletteMatches, PaletteReportError } from './palette.ahk'
import { ArrangeWindow } from './windows.ahk'
import { TestAppCommand } from './fixture.ahk'

export function findWorkspaces(query: string): void {
  if (PaletteMatches('Write notepad', query)) {
    PaletteAddResult('write', 'Write')
  }
  if (PaletteMatches('Sketch paint', query)) {
    PaletteAddResult('sketch', 'Sketch')
  }
}

export function openWorkspace(id: string, monitor: number): void {
  if (id === 'sketch') {
    if (ArrangeWindow(TestAppCommand('invalid'), 'Type AHK Target invalid', monitor, 0.8, 0, 0.4, 1)) {
      PaletteReportError('Invalid fixture layout succeeded.')
    }
    if (!ArrangeWindow(TestAppCommand('left'), 'Type AHK Target left', monitor, 0, 0, 0.333, 1)) {
      PaletteReportError('Left fixture failed.')
    }
    if (!ArrangeWindow(TestAppCommand('right'), 'Type AHK Target right', monitor, 0.333, 0, 0.667, 1)) {
      PaletteReportError('Right fixture failed.')
    }
  }
}
