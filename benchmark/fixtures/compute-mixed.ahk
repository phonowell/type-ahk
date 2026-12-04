#Requires AutoHotkey v2.0
#Include clock.ahk

seed := Integer(BenchSeed())
items := []
Loop 1024
    items.Push(A_Index - 1 + seed)

total := 0
start := BenchNow()
Loop 80 {
    weight := A_Index
    for item in items
        total += item * weight
}
loopTime := BenchNow() - start
BenchAssert(total = (523776 + 1024 * seed) * 3240)

sparse := []
sparse.Length := 1024
Loop 1024 {
    if Mod(A_Index - 1, 4)
        sparse[A_Index] := items[A_Index]
}
total := 0
start := BenchNow()
Loop 12 {
    current := sparse.Clone()
    ; Inline the callback body in the traversal. Its mutations target the input only.
    Loop current.Length {
        if !current.Has(A_Index)
            continue
        if A_Index = 2 {
            current[5] := seed + 4
            current.Delete(6)
            current.Push(-1)
        }
        total += current[A_Index] + 1
    }
}
arrayTime := BenchNow() - start
BenchAssert(total = 12 * (393215 + 768 * (seed + 1)))

entries := Map()
keys := []
for item in items
    keys.Push(String(item))
total := 0
start := BenchNow()
Loop 8 {
    entries.Clear()
    Loop 1024 {
        entries[items[A_Index]] := 1
        entries[keys[A_Index]] := 2
    }
    Loop 1024
        total += entries[items[A_Index]] + entries[keys[A_Index]]
    Loop 512
        entries.Delete(keys[2 * A_Index - 1])
    total += entries.Count
}
mapTime := BenchNow() - start
BenchAssert(total = 36864)

BenchReport("loop-ms", loopTime)
BenchReport("array-ms", arrayTime)
BenchReport("map-ms", mapTime)
