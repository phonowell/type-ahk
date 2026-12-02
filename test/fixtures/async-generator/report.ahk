ReportAsyncGeneratorFailure(error) {
    FileAppend(error is Error ? error.Message "`n" error.Stack : error, "**", "UTF-8-RAW")
    ExitApp(1)
}
