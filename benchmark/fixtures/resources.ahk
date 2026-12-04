#Requires AutoHotkey v2.0
#Include clock.ahk

process := DllCall("OpenProcess", "UInt", 0x1000, "Int", false, "UInt", Integer(A_Args[1]), "Ptr")
BenchAssert(process != 0)
try {
    interval := Integer(A_Args[2])
    start := BenchNow()
    cpu := ReadCpu(process)
    if interval > 0
        Sleep(interval)
    elapsed := BenchNow() - start
    cpu := ReadCpu(process) - cpu
    counters := Buffer(8 + 9 * A_PtrSize, 0)
    NumPut("UInt", counters.Size, counters)
    BenchAssert(!!DllCall("Psapi\GetProcessMemoryInfo", "Ptr", process, "Ptr", counters, "UInt", counters.Size))
    BenchReport("window-ms", elapsed)
    BenchReport("cpu-ms", cpu)
    BenchReport("private-bytes", NumGet(counters, 8 + 8 * A_PtrSize, "UPtr"))
    BenchReport("peak-working-set-bytes", NumGet(counters, 8, "UPtr"))
} finally {
    DllCall("CloseHandle", "Ptr", process)
}

ReadCpu(process) {
    BenchAssert(!!DllCall("GetProcessTimes", "Ptr", process, "Int64*", &created := 0,
        "Int64*", &exited := 0, "Int64*", &kernel := 0, "Int64*", &user := 0))
    return (kernel + user) / 10000.0
}
