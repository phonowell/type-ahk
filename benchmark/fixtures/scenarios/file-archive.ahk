#Requires AutoHotkey v2.0
#Include %A_ScriptDir%\host.ahk

sample := A_ScriptDir "\sample"
names := StrSplit(FileRead(sample "\input.txt", "UTF-8"), Chr(10))
DirCreate(sample "\archive\text")
DirCreate(sample "\archive\data")
for name in names {
    bucket := SubStr(name, -4) == ".txt" ? "text" : "data"
    FileMove(sample "\inbox\" name, sample "\archive\" bucket "\" name)
}
ScenarioFinish(String(names.Length))
