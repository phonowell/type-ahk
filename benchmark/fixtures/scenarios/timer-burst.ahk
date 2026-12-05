#Requires AutoHotkey v2.0
#Include %A_ScriptDir%\..\clock.ahk
#Include %A_ScriptDir%\host.ahk

delays := StrSplit(FileRead(A_ScriptDir "\sample\input.txt", "UTF-8"), Chr(10))
hits := []
hits.Length := delays.Length
remaining := delays.Length
started := BenchNow()
for index, delay in delays
    SetTimer(Tick.Bind(index), -Integer(delay))

Tick(index) {
    global remaining
    hits[index] := (hits.Has(index) ? hits[index] : 0) + 1
    remaining--
    if remaining == 0 {
        BenchReport("dispatch", BenchNow() - started)
        output := String(hits[1])
        Loop hits.Length - 1
            output .= "," hits[A_Index + 1]
        ScenarioFinish(output)
    }
}
