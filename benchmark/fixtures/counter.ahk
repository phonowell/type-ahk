#Requires AutoHotkey v2.0
#Include clock.ahk

MakeCounter() {
    count := 0
    return (*) => ++count
}

next := MakeCounter()
Hotkey("^!F11", (*) => MsgBox(next() = 1 ? "The counter started." : "The same counter is still active."))
BenchReady()
