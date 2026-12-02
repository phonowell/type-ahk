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

export function openWorkspace(id: string): void {
  if (id === 'sketch') {
    if (!ArrangeWindow(TestAppCommand('left'), 'Type AHK Target left', 'left')) {
      PaletteReportError('Left fixture failed.')
    }
    if (!ArrangeWindow(TestAppCommand('right'), 'Type AHK Target right', 'right')) {
      PaletteReportError('Right fixture failed.')
    }
  }
}
