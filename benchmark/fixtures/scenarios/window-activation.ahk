#Requires AutoHotkey v2.0
#Include host.ahk
#Include native.ahk
#Include ..\clock.ahk

ScenarioSetupWindows()
first := Gui("", "type-ahk benchmark A")
second := Gui("", "type-ahk benchmark B")
first.Show("NA x50 y50 w220 h100")
second.Show("NA x300 y50 w220 h100")
titles := StrSplit(FileRead(A_ScriptDir . "\sample\input.txt", "UTF-8"), Chr(10))
output := ""
started := BenchNow()
try {
    for title in titles {
        hwnd := WinExist(title)
        if hwnd != first.Hwnd && hwnd != second.Hwnd
            throw Error("Unexpected fixture window")
        WinActivate(hwnd)
        ScenarioWaitActive(hwnd)
        output .= WinGetTitle(hwnd) . Chr(10)
    }
    BenchReport("dispatch", BenchNow() - started)
} finally {
    first.Destroy()
    second.Destroy()
}
ScenarioFinish(RTrim(output, Chr(10)))
