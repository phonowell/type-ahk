import { Hotkey } from 'type-ahk/ahk'
import { findWorkspaces, openWorkspace } from './catalog.js'
import { PaletteInit, PaletteShow } from './palette.ahk'
import { ChooseWorkspaceMonitor } from './windows.ahk'

PaletteInit(findWorkspaces, openWorkspace, targetMonitor)
Hotkey('^!Space', PaletteShowTrigger)

function PaletteShowTrigger(): void {
  PaletteShow()
}

function targetMonitor(): number {
  return ChooseWorkspaceMonitor()
}
