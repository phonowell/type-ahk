#Requires AutoHotkey v2.0
#Include host.ahk
#Include native.ahk

sample := A_ScriptDir . "\sample"
endpoint := FileRead(sample . "\endpoint.txt", "UTF-8")
output := ""
for id in StrSplit(FileRead(sample . "\input.txt", "UTF-8"), Chr(10))
    output .= ScenarioHttpGet(endpoint . "/" . id) . Chr(10)
ScenarioFinish(RTrim(output, Chr(10)))
