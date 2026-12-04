#Requires AutoHotkey v2.0
#Include %A_ScriptDir%\host.ahk

FormatClipboard(input) {
    output := ""
    for line in StrSplit(input, Chr(10)) {
        fields := StrSplit(line, Chr(9))
        if fields.Length != 3
            continue
        if output != ""
            output .= Chr(13) Chr(10)
        output .= Trim(fields[1], " " Chr(13)) " | " Trim(fields[2], " " Chr(13)) " | " Trim(fields[3], " " Chr(13))
    }
    return output
}

input := FileRead(A_ScriptDir "\sample\input.txt", "UTF-8")
ScenarioFinish(ScenarioClipboard(input, FormatClipboard))
