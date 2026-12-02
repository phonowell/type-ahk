import { Hotkey } from 'type-ahk/ahk'
import { findWorkspaces, openWorkspace } from './catalog.js'
import { PaletteInit, PaletteShow } from './palette.ahk'

PaletteInit(findWorkspaces, openWorkspace)
Hotkey('^!Space', PaletteShowTrigger)

function PaletteShowTrigger(): void {
  PaletteShow()
}
