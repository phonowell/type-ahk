import { A_TrayMenu, ExitApp, Gui, HotIf, HotIfWinActive, Hotkey, InStr, MsgBox, outNumber, setIconTip, WinActivate } from 'type-ahk/ahk'
import type { GuiControl, GuiListBox } from 'type-ahk/ahk'
import { workArea } from './windows.ts'

let controller: WorkspacePalette

export function PaletteInit(search: (query: string) => void, launch: (id: string, monitor: number) => void,
  chooseMonitor: () => number): void {
  controller = new WorkspacePalette(search, launch, chooseMonitor)
}

export function PaletteShow(): void { controller.show() }
export function PaletteAddResult(id: string, label: string): void { controller.addResult(id, label) }
export function PaletteReportError(message: string): void { controller.errors.push(message) }

export function PaletteMatches(text: string, query: string): boolean {
  const search = query.trim()
  return search === '' || InStr(text, search) > 0
}

class WorkspacePalette {
  private readonly panel: Gui
  private readonly query: GuiControl
  private readonly rows: GuiListBox
  private readonly status: GuiControl
  private readonly button: GuiControl
  private ids: string[] = []
  errors: string[] = []
  private opening = false
  private showAfterLaunch = false
  private monitor = 1

  constructor(private search: (query: string) => void, private launch: (id: string, monitor: number) => void,
    private chooseMonitor: () => number) {
    this.panel = new Gui('+AlwaysOnTop +ToolWindow -MaximizeBox -MinimizeBox', 'Type AHK Workspaces')
    this.panel.SetFont('s11', 'Inter')
    this.panel.AddText('w460', 'Search workspaces')
    this.query = this.panel.AddEdit('w460')
    this.rows = this.panel.AddListBox('w460 r6')
    this.status = this.panel.AddText('w360')
    this.button = this.panel.AddButton('x+12 yp-5 w88 Default', 'Open')

    this.query.OnEvent('Change', () => this.refresh())
    this.rows.OnEvent('DoubleClick', () => this.open())
    this.button.OnEvent('Click', () => this.open())
    this.panel.OnEvent('Escape', () => this.panel.Hide())
    this.panel.OnEvent('Close', () => this.panel.Hide())

    HotIfWinActive(`ahk_id ${this.panel.Hwnd}`)
    Hotkey('Up', () => this.selectAdjacent(-1))
    Hotkey('Down', () => this.selectAdjacent(1))
    Hotkey('Enter', () => this.open())
    HotIf()
    A_TrayMenu.Delete()
    A_TrayMenu.Add('Open workspaces', () => this.show())
    A_TrayMenu.Add('Exit', () => ExitApp())
    A_TrayMenu.Default = 'Open workspaces'
    setIconTip('Type AHK Workspaces')
  }

  show(): void {
    if (this.opening) {
      this.showAfterLaunch = true
      return
    }
    this.query.Value = ''
    this.refresh()
    this.panel.Show('AutoSize Hide')
    const width = outNumber(), height = outNumber()
    this.panel.GetPos(outNumber(), outNumber(), width, height)
    this.monitor = this.chooseMonitor()
    const bounds = workArea(this.monitor)
    const x = bounds.left + Math.floor((bounds.right - bounds.left - width.value!) / 2)
    const y = bounds.top + Math.floor((bounds.bottom - bounds.top - height.value!) / 3)
    this.panel.Show(`x${x} y${y}`)
    WinActivate(this.panel.Hwnd)
    this.query.Focus()
  }

  refresh(): void {
    this.rows.Delete()
    this.ids = []
    this.search(this.query.Value)
    this.button.Enabled = this.ids.length > 0
    this.status.Text = this.ids.length > 0 ? '' : 'No matching workspaces'
    if (this.ids.length) this.rows.Choose(1)
  }

  addResult(id: string, label: string): void {
    this.ids.push(id)
    this.rows.Add([label])
  }

  selectAdjacent(delta: number): void {
    if (this.ids.length) {
      const index = this.rows.Value + delta
      this.rows.Choose(index < 1 ? 1 : index > this.ids.length ? this.ids.length : index)
    }
  }

  open(): void {
    const selection = this.rows.Value
    if (!selection || this.opening) return
    this.opening = true
    this.panel.Hide()
    this.errors = []
    try {
      this.launch(this.ids[selection - 1]!, this.monitor)
      if (this.errors.length) {
        let message = ''
        for (const entry of this.errors) message += (message ? '\n' : '') + entry
        MsgBox(message, 'Workspace setup')
      }
    } finally {
      this.opening = false
      if (this.showAfterLaunch) {
        this.showAfterLaunch = false
        this.show()
      }
    }
  }
}
