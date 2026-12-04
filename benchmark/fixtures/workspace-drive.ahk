#Requires AutoHotkey v2.0
#Include clock.ahk

try {
    SetTitleMatchMode(3)
    SendLevel(1)
    SetKeyDelay(-1, -1)
    CoordMode("Mouse", "Screen")
    MonitorGetWorkArea(MonitorGetPrimary(), &left, &top, &right, &bottom)
    MouseMove(left + (right - left) // 2, top + (bottom - top) // 2, 0)
    middle := left + Round((right - left) * 0.333)
    palette := "Type AHK Workspaces ahk_pid " A_Args[1]
    first := WinWait("Type AHK Target left ahk_pid " A_Args[2],, 5)
    second := WinWait("Type AHK Target right ahk_pid " A_Args[3],, 5)
    if !first || !second
        throw Error("Controlled windows failed to open.")
    Loop Integer(A_Args[4]) {
        WinMove(left + 40, top + 40, 240, 160, first)
        WinMove(left + 70, top + 70, 240, 160, second)
        start := BenchNow()
        SendEvent("{Ctrl down}{Alt down}{Space}{Alt up}{Ctrl up}")
        WaitFor(() => IsReady(palette), "focused search box")
        openMs := BenchNow() - start

        start := BenchNow()
        SendEvent("paint")
        WaitFor(() => HasSketch(palette), "filtered search result")
        searchMs := BenchNow() - start

        start := BenchNow()
        SendEvent("{Enter}")
        WaitFor(() => !WinExist(palette)
            && HasBounds(first, left, top, middle - left, bottom - top)
            && HasBounds(second, middle, top, right - middle, bottom - top), "arranged windows")
        layoutMs := BenchNow() - start
        BenchReport("hotkey-to-focus", openMs)
        BenchReport("edit-to-result", searchMs)
        BenchReport("confirm-to-layout", layoutMs)
    }
} catch as failure {
    FileAppend(failure.Message " at line " failure.Line Chr(10), "**", "UTF-8-RAW")
    ExitApp(1)
}

WaitFor(predicate, description) {
    deadline := BenchNow() + 4000
    loop {
        try {
            if predicate.Call()
                return
        } catch OSError, TargetError {
            ; A native control query can race with a window update.
        }
        if BenchNow() >= deadline
            throw Error("Timed out waiting for " description)
        DllCall("Sleep", "UInt", 1)
    }
}

IsReady(palette) {
    if !WinActive(palette)
        return false
    rows := ControlGetItems("ListBox1", palette)
    return ControlGetFocus(palette) = ControlGetHwnd("Edit1", palette)
        && rows.Length = 2 && rows[1] = "Write" && rows[2] = "Sketch"
}

HasSketch(palette) {
    rows := ControlGetItems("ListBox1", palette)
    return rows.Length = 1 && rows[1] = "Sketch" && ControlGetText("Edit1", palette) = "paint"
}

HasBounds(handle, x, y, w, h) {
    WinGetPos(&actualX, &actualY, &actualW, &actualH, handle)
    return actualX = x && actualY = y && actualW = w && actualH = h
}
