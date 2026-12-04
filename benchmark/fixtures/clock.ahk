BenchNow() {
    static frequency := 0
    if !frequency
        DllCall("QueryPerformanceFrequency", "Int64*", &frequency)
    DllCall("QueryPerformanceCounter", "Int64*", &ticks := 0)
    return ticks * 1000.0 / frequency
}

BenchReady() {
    FileAppend("ready" Chr(10), "*", "UTF-8-RAW")
}

BenchAssert(condition) {
    if !condition {
        FileAppend("Benchmark checksum mismatch" Chr(10), "**", "UTF-8-RAW")
        ExitApp(1)
    }
}

BenchReport(metric, value) {
    FileAppend(metric " " Format("{:.9f}", value) Chr(10), "*", "UTF-8-RAW")
}

BenchResident() {
    Persistent()
    BenchReady()
}

BenchSeed() {
    return Float(A_Args[1])
}

BenchHold() {
    if A_Args.Length > 1
        BenchResident()
}
