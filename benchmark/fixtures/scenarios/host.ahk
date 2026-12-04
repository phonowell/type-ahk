OnError(ScenarioError)

ScenarioError(error, mode) {
    FileAppend(error.Message Chr(10) error.Stack Chr(10), "**", "UTF-8-RAW")
    ExitApp(1)
}

ScenarioDirectory(path) {
    DirCreate(path)
}

ScenarioClipboard(input, transform) {
    sequence := DllCall("GetClipboardSequenceNumber", "UInt")
    backup := ClipboardAll()
    if DllCall("GetClipboardSequenceNumber", "UInt") != sequence
        throw Error("Clipboard changed during snapshot")
    try {
        A_Clipboard := input
        sequence := DllCall("GetClipboardSequenceNumber", "UInt")
        if A_Clipboard != input
            throw Error("Clipboard input changed")
        output := transform.Call(A_Clipboard)
        if DllCall("GetClipboardSequenceNumber", "UInt") != sequence
            throw Error("Clipboard changed during formatting")
        A_Clipboard := output
        sequence := DllCall("GetClipboardSequenceNumber", "UInt")
        return A_Clipboard
    } finally {
        if DllCall("GetClipboardSequenceNumber", "UInt") == sequence
            A_Clipboard := backup
    }
}

ScenarioFinish(output) {
    FileAppend(output, A_ScriptDir "\sample\result.txt", "UTF-8-RAW")
    if A_Args.Length > 1 && A_Args[2] == "hold" {
        Persistent()
        FileAppend("ready" Chr(10), "*", "UTF-8-RAW")
    } else
        ExitApp()
}
