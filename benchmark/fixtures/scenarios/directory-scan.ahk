#Requires AutoHotkey v2.0
#Include host.ahk
#Include native.ahk

output := ""
for row in ScenarioListFiles(A_ScriptDir . "\sample\tree")
    output .= row . Chr(10)
ScenarioFinish(Sort(RTrim(output, Chr(10)), "C"))
