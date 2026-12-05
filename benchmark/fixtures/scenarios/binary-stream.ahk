#Requires AutoHotkey v2.0
#Include host.ahk
#Include native.ahk

count := 0
sum := 0
high := 0
ScenarioOpenBinary(A_ScriptDir . "\sample\stream.bin")
try {
    while (block := ScenarioReadBinary(4096)).Size {
        Loop block.Size {
            byte := NumGet(block, A_Index - 1, "UChar")
            sum += byte
            if byte >= 128
                high++
        }
        count += block.Size
    }
} finally
    ScenarioCloseBinary()
ScenarioFinish(count . "," . sum . "," . high)
