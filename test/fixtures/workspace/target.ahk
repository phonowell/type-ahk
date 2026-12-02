#Requires AutoHotkey v2.0
#SingleInstance Off

target := Gui(, "Type AHK Target " A_Args[1])
target.AddText(, A_Args[1])
target.OnEvent("Close", (*) => ExitApp())
target.Show("w240 h160")
