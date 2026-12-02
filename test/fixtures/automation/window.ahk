ShowAutomationFixture() {
    static fixture := Gui(, "Type AHK automation fixture")
    fixture.AddText(, "Native API acceptance")
    fixture.Show("w120 h100")
}

AutomationFixtureMoved(handle) {
    WinGetPos(&x, &y, &width, &height, Integer(handle))
    return x = 20 && y = 40 && width = 320 && height = 180
}
