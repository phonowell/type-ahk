import { PaletteAddResult, PaletteMatches, PaletteReportError } from './palette.ahk'
import { ArrangeWindow } from './windows.ahk'

interface Application {
  name: string
  command: string
  selector: string
  region: Region
}

interface Region {
  x: number
  y: number
  width: number
  height: number
}

interface Workspace {
  id: string
  label: string
  apps: readonly Application[]
}

const left: Region = { x: 0, y: 0, width: 0.5, height: 1 }
const right: Region = { x: 0.5, y: 0, width: 0.5, height: 1 }

const files: Application = {
  name: 'File Explorer',
  command: 'explorer.exe',
  selector: 'ahk_class CabinetWClass',
  region: right,
}

const workspaces: readonly Workspace[] = [
  {
    id: 'write',
    label: 'Write · Notepad + File Explorer',
    apps: [{ name: 'Notepad', command: 'notepad.exe', selector: 'ahk_exe notepad.exe', region: left }, files],
  },
  {
    id: 'sketch',
    label: 'Sketch · Paint + File Explorer',
    apps: [{ name: 'Paint', command: 'mspaint.exe', selector: 'ahk_exe mspaint.exe', region: left }, files],
  },
]

export function findWorkspaces(query: string): void {
  for (const workspace of workspaces) {
    if (PaletteMatches(workspace.label, query)) {
      PaletteAddResult(workspace.id, workspace.label)
    }
  }
}

export function openWorkspace(id: string, monitor: number): void {
  for (const workspace of workspaces) {
    if (workspace.id !== id) {
      continue
    }
    for (const app of workspace.apps) {
      openApp(app, monitor)
    }
    return
  }
}

function openApp(app: Application, monitor: number): void {
  const region = app.region
  if (!ArrangeWindow(app.command, app.selector, monitor, region.x, region.y, region.width, region.height)) {
    PaletteReportError(`Could not arrange ${app.name}.`)
  }
}
