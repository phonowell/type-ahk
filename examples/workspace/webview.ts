import { A_TrayMenu, ExitApp, Hotkey, MsgBox, openWebView } from 'type-ahk/ahk'
import type { WebViewWindow } from 'type-ahk/ahk'
import { launchWorkspaceEntries, searchWorkspaceEntries } from './catalog.ts'
import { ChooseWorkspaceMonitor } from './windows.ts'

let window: WebViewWindow | undefined
let opening = false
let monitor = 1

function launch(id: string): string[] {
  const errors = launchWorkspaceEntries(id, monitor)
  if (!errors.length && window) window.hide()
  return errors
}

async function showPalette(): Promise<void> {
  if (opening) return
  opening = true
  try {
    monitor = ChooseWorkspaceMonitor()
    if (!window) {
      window = await openWebView('./ui/index.html', {
        title: 'Type AHK Workspaces',
        width: 520,
        height: 330,
        hideOnClose: true,
        actions: { search: searchWorkspaceEntries, launch, hide: () => window?.hide() },
      })
    }
    window.show()
    await window.call('focusSearch')
  } catch (error) {
    MsgBox(error instanceof Error ? error.message : 'Could not open the workspace palette.', 'Type AHK Workspaces')
  } finally {
    opening = false
  }
}

Hotkey('^!Space', () => { showPalette() })
A_TrayMenu.Delete()
A_TrayMenu.Add('Open workspaces', () => { showPalette() })
A_TrayMenu.Add('Exit', () => ExitApp())
A_TrayMenu.Default = 'Open workspaces'
