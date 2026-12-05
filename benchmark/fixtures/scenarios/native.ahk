ScenarioListFiles(path) {
    files := []
    Loop Files path "\*", "FR"
        if A_LoopFileExt == "txt"
            files.Push(StrReplace(SubStr(A_LoopFileFullPath, StrLen(path) + 2), "\", "/") . Chr(9) . A_LoopFileSize)
    return files
}

ScenarioOpenBinary(path) {
    global scenarioInputFile := FileOpen(path, "r")
}

ScenarioReadBinary(size) {
    global scenarioInputFile
    bytes := Buffer(size)
    bytes.Size := scenarioInputFile.RawRead(bytes, size)
    return bytes
}

ScenarioCloseBinary() {
    global scenarioInputFile
    scenarioInputFile.Close()
    scenarioInputFile := ""
}

ScenarioHttpGet(url) {
    static request := ComObject("WinHttp.WinHttpRequest.5.1")
    request.Open("GET", url, false)
    request.SetProxy(1)
    request.SetTimeouts(1000, 1000, 1000, 1000)
    request.Send()
    if request.Status != 200
        throw Error("Unexpected HTTP status " . request.Status)
    return request.ResponseText
}

ScenarioSetupWindows() {
    SetWinDelay(-1)
    SetTitleMatchMode(3)
}

ScenarioWaitActive(hwnd) {
    if !WinWaitActive(Integer(hwnd), , 1)
        throw Error("Fixture window failed to activate")
}

ScenarioPostClick(hwnd) {
    if !DllCall("User32\PostMessageW", "Ptr", Integer(hwnd), "UInt", 0xF5, "UPtr", 0, "Ptr", 0, "Int")
        throw Error("Could not post fixture button click")
}
