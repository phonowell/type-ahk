#Requires AutoHotkey v2.0
#Include clock.ahk

values := []
Loop 1000
    values.Push(A_Index - 1)

total := 0
start := BenchNow()
Loop 10 {
    if Abs(total) <= 9007198004765991 && total == Floor(total)
        total += 1249975000.0
    else {
        Loop 50000
            total += A_Index - 1
    }
}
loopMs := BenchNow() - start
BenchAssert(total = 12499750000)

total := 0
start := BenchNow()
Loop 30 {
    partial := 0
    for value in values {
        mapped := value * 2
        if Mod(mapped, 4) = 0
            partial += mapped
    }
    total += partial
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
