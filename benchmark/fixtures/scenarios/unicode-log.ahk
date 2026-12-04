#Requires AutoHotkey v2.0
#Include %A_ScriptDir%\host.ahk

input := FileRead(A_ScriptDir "\sample\input.txt", "UTF-8")
counts := Map()
order := []
rejected := 0
for line in StrSplit(input, Chr(10)) {
    fields := StrSplit(line, Chr(9))
    level := StrUpper(Trim(fields[1], " " Chr(13)))
    if fields.Length != 3 || (level != "INFO" && level != "WARN" && level != "ERROR") {
        rejected++
        continue
    }
    key := level Chr(9) Trim(fields[2], " " Chr(13))
    if !counts.Has(key)
        order.Push(key)
    counts[key] := counts.Get(key, 0) + 1
}
output := "rejected" Chr(9) rejected
for key in order
    output .= Chr(10) key Chr(9) counts[key]
ScenarioFinish(output)
