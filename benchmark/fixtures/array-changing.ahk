#Requires AutoHotkey v2.0
#Include clock.ahk

seed := Integer(BenchSeed())
samples := []
samples.Length := 257 + 17 * seed
steady := 0
Loop samples.Length - 1 {
    i := A_Index
    if Mod(i + seed, 5) {
        samples[i + 1] := i - seed
        if i != 2 && i != 3
            steady += 2 * (i - seed) + 1
    }
}
expected := 0
Loop 16
    expected += A_Index * (steady + 4 * (seed + A_Index) + 12)
total := 0
start := BenchNow()
Loop 16 {
    pass := A_Index
    samples[1] := seed + pass
    current := samples.Clone()
    value := 0
    Loop current.Length {
        if !current.Has(A_Index)
            continue
        if A_Index == 1 {
            current[3] := current[1] + 5
            current.Delete(4)
            current.Push(19)
        }
        value += 2 * current[A_Index] + 1
    }
    total += pass * value
}
elapsed := BenchNow() - start
BenchAssert(total == expected)
BenchReport("array-ms", elapsed)
