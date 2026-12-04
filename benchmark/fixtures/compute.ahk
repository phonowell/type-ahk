#Requires AutoHotkey v2.0
#Include clock.ahk

values := []
Loop 1000
    values.Push(A_Index - 1)

total := 0
start := BenchNow()
Loop 10 {
    Loop 50000
        total += A_Index - 1
}
loopMs := BenchNow() - start
BenchAssert(total = 12499750000)

total := 0
start := BenchNow()
Loop 30 {
    mapped := []
    for value in values
        mapped.Push(value * 2)
    filtered := []
    for value in mapped {
        if Mod(value, 4) = 0
            filtered.Push(value)
    }
    for value in filtered
        total += value
}
arrayMs := BenchNow() - start
BenchAssert(total = 14970000)

entries := Map()
total := 0
start := BenchNow()
Loop 30 {
    entries.Clear()
    for value in values
        entries[value] := value * 2
    for value in values
        total += entries[value]
}
mapMs := BenchNow() - start
BenchAssert(total = 29970000)

BenchReport("loop-ms", loopMs)
BenchReport("array-ms", arrayMs)
BenchReport("map-ms", mapMs)
