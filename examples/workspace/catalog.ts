import { PaletteAddResult, PaletteMatches, PaletteReportError } from './palette.ahk'
import { ArrangeWindow } from './windows.ahk'

interface Application {
  name: string
  command: string
  selector: string
  side: 'left' | 'right'
}

interface Workspace {
  id: string
  label: string
  apps: readonly Application[]
}

const files: Application = {
  name: 'File Explorer',
  command: 'explorer.exe',
  selector: 'ahk_class CabinetWClass',
  side: 'right',
}

const workspaces: readonly Workspace[] = [
  {
    id: 'write',
    label: 'Write · Notepad + File Explorer',
    apps: [{ name: 'Notepad', command: 'notepad.exe', selector: 'ahk_exe notepad.exe', side: 'left' }, files],
  },
  {
    id: 'sketch',
    label: 'Sketch · Paint + File Explorer',
    apps: [{ name: 'Paint', command: 'mspaint.exe', selector: 'ahk_exe mspaint.exe', side: 'left' }, files],
  },
]

export function findWorkspaces(query: string): void {
  for (const workspace of workspaces) {
    if (PaletteMatches(workspace.label, query)) {
      PaletteAddResult(workspace.id, workspace.label)
    }
  }
}

export function openWorkspace(id: string): void {
  for (const workspace of workspaces) {
    if (workspace.id !== id) {
      continue
    }
    for (const app of workspace.apps) {
      openApp(app)
    }
    return
  }
}

function openApp(app: Application): void {
  if (!ArrangeWindow(app.command, app.selector, app.side)) {
    PaletteReportError(`Could not arrange ${app.name}.`)
  }
}
