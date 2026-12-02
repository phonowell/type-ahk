ReportRuntimeErrors() {
    OnError(PrintRuntimeError)
}

PrintRuntimeError(problem, *) {
    FileAppend(problem.Line Chr(10), "**", "UTF-8-RAW")
    ExitApp(70)
}
