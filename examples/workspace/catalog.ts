import { PaletteAddResult, PaletteMatches, PaletteReportError } from './palette.ts'
import { ArrangeWindow } from './windows.ts'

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
  for (const entry of searchWorkspaceEntries(query)) {
    PaletteAddResult(entry.id, entry.label)
  }
}

export function searchWorkspaceEntries(query: string): { id: string; label: string }[] {
  const entries: { id: string; label: string }[] = []
  for (const workspace of workspaces) {
    if (PaletteMatches(workspace.label, query)) entries.push({ id: workspace.id, label: workspace.label })
  }
  return entries
}

export function launchWorkspaceEntries(id: string, monitor: number): string[] {
  const errors: string[] = []
  for (const workspace of workspaces) {
    if (workspace.id !== id) {
      continue
    }
    for (const app of workspace.apps) {
      const { x, y, width, height } = app.region
      if (!ArrangeWindow(app.command, app.selector, monitor, x, y, width, height)) {
        errors.push(`Could not arrange ${app.name}.`)
      }
    }
    return errors
  }
  return ['The selected workspace no longer exists.']
}

export function openWorkspace(id: string, monitor: number): void {
  for (const message of launchWorkspaceEntries(id, monitor)) PaletteReportError(message)
}
