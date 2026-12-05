#Requires AutoHotkey v2.0
#Include host.ahk

sample := A_ScriptDir . "\sample"
output := ""
for args in StrSplit(FileRead(sample . "\input.txt", "UTF-8"), Chr(10)) {
    code := RunWait('"' . A_ComSpec . '" /d /q /c child.cmd ' . args . " > child.out", sample, "Hide")
    output .= Trim(FileRead(sample . "\child.out", "UTF-8"), "`r`n") . Chr(9) . code . Chr(10)
}
ScenarioFinish(RTrim(output, Chr(10)))
