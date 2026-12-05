#Requires AutoHotkey v2.0
#Include host.ahk
#Include native.ahk
#Include ..\clock.ahk

panel := Gui("", "type-ahk benchmark controls")
status := panel.AddText("w100", "0")
plus := panel.AddButton("", "Plus")
minus := panel.AddButton("", "Minus")
value := 0
delivered := 0
Update(step) {
    global value, delivered, status
    value += step
    status.Text := String(value)
    delivered++
}
plus.OnEvent("Click", (*) => Update(1))
minus.OnEvent("Click", (*) => Update(-1))
panel.Show("NA x50 y50")
actions := StrSplit(FileRead(A_ScriptDir . "\sample\input.txt", "UTF-8"), Chr(10))
output := ""
started := BenchNow()
try {
    for action in actions {
        expected := delivered + 1
        deadline := BenchNow() + 1000
        ScenarioPostClick(action == "plus" ? plus.Hwnd : minus.Hwnd)
        while delivered < expected && BenchNow() < deadline
            Sleep(-1)
        if delivered != expected
            throw Error("Unexpected GUI event count")
        output .= status.Text . Chr(10)
    }
    Sleep(-1)
    if delivered != actions.Length
        throw Error("Duplicate GUI event")
    BenchReport("dispatch", BenchNow() - started)
} finally
    panel.Destroy()
ScenarioFinish(RTrim(output, Chr(10)))
