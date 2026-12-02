import { Hotkey } from 'type-ahk/ahk'
import { findWorkspaces, openWorkspace } from './catalog.js'
import { PaletteInit, PaletteShow } from './palette.ahk'
import { ChooseWorkspaceMonitor } from './windows.ahk'

PaletteInit(findWorkspaces, openWorkspace, () => ChooseWorkspaceMonitor())
Hotkey('^!Space', () => PaletteShow())
