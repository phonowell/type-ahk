PaletteInit(search, launch, chooseMonitor) {
    PaletteController(search, launch, chooseMonitor)
}

PaletteShow() {
    PaletteController().Show()
}

PaletteAddResult(id, label) {
    PaletteController().AddResult(id, label)
}

PaletteMatches(text, query) {
    query := Trim(query)
    return query = "" || InStr(text, query) > 0
}

PaletteReportError(message) {
    PaletteController().errors.Push(message)
}

PaletteController(search?, launch?, chooseMonitor?) {
    static controller
    if IsSet(search) {
        controller := WorkspacePalette(search, launch, chooseMonitor)
    }
    return controller
}

class WorkspacePalette {
    __New(search, launch, chooseMonitor) {
        this.search := search
        this.launch := launch
        this.chooseMonitor := chooseMonitor
        this.ids := []
        this.errors := []
        this.opening := false
        this.showAfterLaunch := false
        this.panel := Gui("+AlwaysOnTop +ToolWindow -MaximizeBox -MinimizeBox", "Type AHK Workspaces")
        this.panel.SetFont("s11", "Inter")
        this.panel.AddText("w460", "Search workspaces")
        this.query := this.panel.AddEdit("w460")
        this.rows := this.panel.AddListBox("w460 r6")
        this.status := this.panel.AddText("w360")
        this.openButton := this.panel.AddButton("x+12 yp-5 w88 Default", "Open")

        this.query.OnEvent("Change", (*) => this.Refresh())
        this.rows.OnEvent("DoubleClick", (*) => this.Open())
        this.openButton.OnEvent("Click", (*) => this.Open())
        this.panel.OnEvent("Escape", (*) => this.panel.Hide())
        this.panel.OnEvent("Close", (*) => this.panel.Hide())

        HotIfWinActive("ahk_id " this.panel.Hwnd)
        Hotkey("Up", (*) => this.SelectAdjacent(-1))
        Hotkey("Down", (*) => this.SelectAdjacent(1))
        Hotkey("Enter", (*) => this.Open())
        HotIf()
        A_TrayMenu.Delete()
        A_TrayMenu.Add("Open workspaces", (*) => this.Show())
        A_TrayMenu.Add("Exit", (*) => ExitApp())
        A_TrayMenu.Default := "Open workspaces"
        A_IconTip := "Type AHK Workspaces"
    }

    Show() {
        if this.opening {
            this.showAfterLaunch := true
            return
        }
        this.query.Value := ""
        this.Refresh()
        this.panel.Show("AutoSize Hide")
        this.panel.GetPos(,, &width, &height)
        this.monitor := Integer(this.chooseMonitor.Call())
        MonitorGetWorkArea(this.monitor, &left, &top, &right, &bottom)
        x := left + (right - left - width) // 2
        y := top + (bottom - top - height) // 3
        this.panel.Show("x" x " y" y)
        WinActivate(this.panel.Hwnd)
        this.query.Focus()
    }

    Refresh() {
        this.rows.Delete()
        this.ids := []
        this.search.Call(this.query.Value)
        this.openButton.Enabled := this.ids.Length > 0
        this.status.Text := this.ids.Length ? "" : "No matching workspaces"
        if this.ids.Length {
            this.rows.Choose(1)
        }
    }

    AddResult(id, label) {
        this.ids.Push(id)
        this.rows.Add([label])
    }

    SelectAdjacent(delta) {
        if this.ids.Length {
            this.rows.Choose(Max(1, Min(this.ids.Length, this.rows.Value + delta)))
        }
    }

    Open() {
        selection := this.rows.Value
        if !selection || this.opening {
            return
        }
        this.opening := true
        this.panel.Hide()
        this.errors := []
        try {
            this.launch.Call(this.ids[selection], Float(this.monitor))
            if this.errors.Length {
                message := ""
                for entry in this.errors {
                    message .= entry . Chr(10)
                }
                MsgBox(RTrim(message), "Workspace setup")
            }
        } finally {
            this.opening := false
            if this.showAfterLaunch {
                this.showAfterLaunch := false
                this.Show()
            }
        }
    }
}
