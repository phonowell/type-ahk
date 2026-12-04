import { Hotkey } from 'type-ahk/ahk'
import { findWorkspaces, openWorkspace } from './catalog.js'
import { PaletteInit, PaletteShow } from './palette.ts'
import { ChooseWorkspaceMonitor } from './windows.ts'

PaletteInit(findWorkspaces, openWorkspace, () => ChooseWorkspaceMonitor())
Hotkey('^!Space', () => PaletteShow())
