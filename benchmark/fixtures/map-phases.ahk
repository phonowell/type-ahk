#Requires AutoHotkey v2.0
#Include clock.ahk

seed := Integer(BenchSeed())
count := seed > 100 ? 509 : 2048
keys := []
missing := []
Loop count {
    i := A_Index - 1
    n := Mod(i * (2 * seed + 1) + seed, count)
    if Mod(i, 3) = 0 {
        keys.Push(String(n))
        missing.Push(String(n + count))
    } else {
        k := Mod(i, 3) = 1 ? n : n + 0.25
        keys.Push(k)
        missing.Push(k + count)
    }
}

entries := Map()
start := BenchNow()
Loop count
    entries[keys[A_Index]] := A_Index - 1
insertTime := BenchNow() - start
BenchAssert(entries.Count = count)
Loop count
    BenchAssert(entries[keys[A_Index]] = A_Index - 1)

start := BenchNow()
Loop count
    entries[keys[A_Index]] := seed + A_Index - 1
updateTime := BenchNow() - start
BenchAssert(entries.Count = count)

total := 0
start := BenchNow()
Loop count
    total += entries[keys[A_Index]]
hitTime := BenchNow() - start
BenchAssert(total = count * seed + count * (count - 1) / 2)

misses := 0
start := BenchNow()
Loop count {
    if entries.Get(missing[A_Index], -1) = -1
        misses++
}
missTime := BenchNow() - start
BenchAssert(misses = count)

start := BenchNow()
Loop Ceil(count / 2)
    entries.Delete(keys[2 * A_Index - 1])
deleteTime := BenchNow() - start
BenchAssert(entries.Count = Floor(count / 2))
Loop count
    BenchAssert(entries.Get(keys[A_Index], -1) = (Mod(A_Index, 2) ? -1 : seed + A_Index - 1))

BenchReport("insert-ms", insertTime)
BenchReport("update-ms", updateTime)
BenchReport("hit-ms", hitTime)
BenchReport("miss-ms", missTime)
BenchReport("delete-ms", deleteTime)

capacity := seed > 100 ? 47 : 128
rounds := capacity * 32 + seed
cache := Map()
Loop capacity
    cache[A_Index - 1] := A_Index - 1
start := BenchNow()
Loop rounds {
    i := A_Index - 1
    cache.Delete(i)
    cache[i + capacity] := i + capacity
}
churn := BenchNow() - start
BenchAssert(cache.Count = capacity)
Loop capacity {
    i := rounds + A_Index - 1
    BenchAssert(cache[i] = i)
}
visited := 0
checksum := 0
start := BenchNow()
Loop 32 {
    for k, v in cache {
        checksum += k + v
        visited++
    }
}
scan := BenchNow() - start
BenchAssert(visited = capacity * 32)
BenchAssert(checksum = visited * (2 * rounds + capacity - 1))
BenchReport("churn-ms", churn)
BenchReport("scan-ms", scan)
