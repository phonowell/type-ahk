#Requires AutoHotkey v2.0

try {
    SetTitleMatchMode(3)
    SendLevel(1)
    SetKeyDelay(25, 35)
    CoordMode("Mouse", "Screen")
    MonitorGetWorkArea(MonitorGetPrimary(), &workLeft, &workTop, &workRight, &workBottom)
    MouseMove(workLeft + (workRight - workLeft) // 2, workTop + (workBottom - workTop) // 2, 0)
    palette := "Type AHK Workspaces ahk_pid " A_Args[1]
    first := "Type AHK Target left"
    second := "Type AHK Target right"
    OpenPalette(palette, "initial open")
    if A_Args.Length > 1 && A_Args[2] = "webview" {
        Sleep(650)
        SendEvent("notepad")
        Sleep(450)
        SendEvent("{Enter}")
        WaitFor(() => !WinExist(palette), "WebView workspace selection")
        first := WinWait("ahk_exe notepad.exe",, 6)
        second := WinWait("ahk_class CabinetWClass",, 6)
        Assert(first && second, "WebView selection opened Notepad and Explorer")
        WaitFor(() => IsArranged(first, second, 0.5), "WebView selection arranged the windows")
        FileAppend("stock workspace ok" Chr(10), "*", "UTF-8-RAW")
        ExitApp()
    }
    if A_Args.Length > 1 && A_Args[2] = "stock" {
        ValidateStockWorkspace(palette)
        ExitApp()
    }
    Assert(EqualRows(ControlGetItems("ListBox1", palette), ["Write", "Sketch"]), "initial results")
    Assert(ControlGetFocus(palette) = ControlGetHwnd("Edit1", palette), "initial search focus")

    SendEvent("unknown")
    WaitFor(() => ControlGetItems("ListBox1", palette).Length = 0, "empty query result")
    SendEvent("{Esc}")
    WaitFor(() => !WinExist(palette), "dismissed palette")
    OpenPalette(palette, "after Escape")
    Assert(ControlGetText("Edit1", palette) = "", "reset query")
    SendEvent("PAINT")
    WaitFor(() => EqualRows(ControlGetItems("ListBox1", palette), ["Sketch"]), "filtered results")
    SendEvent("{Enter}")
    WaitFor(() => !WinExist(palette), "Enter dismissed the palette")

    leftHandle := WinWait(first,, 6)
    rightHandle := WinWait(second,, 6)
    Assert(leftHandle && rightHandle, "both apps started, left=" leftHandle ", right=" rightHandle)
    WaitFor(() => IsArranged(leftHandle, rightHandle), "left and right positions")
    Assert(!WinExist("Type AHK Target invalid"), "invalid layout did not launch an app")

    WinMove(100, 100, 240, 160, "ahk_id " leftHandle)
    WinMove(130, 130, 240, 160, "ahk_id " rightHandle)
    OpenPalette(palette, "after the first layout")
    SendEvent("{Down}")
    WaitFor(() => ControlGetChoice("ListBox1", palette) = "Sketch", "Down selected Sketch")
    SendEvent("{Enter}")
    WaitFor(() => !WinExist(palette), "second Enter dismissed the palette")
    WaitFor(() => IsArranged(leftHandle, rightHandle), "positions after reopening")
    Assert(WinGetList(first).Length = 1 && WinGetList(second).Length = 1, "existing window reuse")
    FileAppend("workspace launcher ok" Chr(10), "*", "UTF-8-RAW")
} catch as failure {
    FileAppend(failure.Message " at line " failure.Line Chr(10), "**", "UTF-8-RAW")
    exitCode := 1
} finally {
    for title in ["Type AHK Target left", "Type AHK Target right", "Type AHK Target invalid"] {
        for handle in WinGetList(title) {
            try WinClose("ahk_id " handle)
        }
    }
    ExitApp(IsSet(exitCode) ? exitCode : 0)
}

ValidateStockWorkspace(palette) {
    Assert(EqualRows(ControlGetItems("ListBox1", palette), [
        "Write " Chr(183) " Notepad + File Explorer", "Sketch " Chr(183) " Paint + File Explorer",
    ]), "default workspace catalog")
    SendEvent("notepad")
    WaitFor(() => ControlGetItems("ListBox1", palette).Length = 1, "stock catalog search")
    SendEvent("{Enter}")
    WaitFor(() => !WinExist(palette), "stock workspace selection")
    first := WinWait("ahk_exe notepad.exe",, 6)
    second := WinWait("ahk_class CabinetWClass",, 6)
    Assert(first && second, "Notepad and File Explorer are present, notepad=" first ", explorer=" second)
    WaitFor(() => IsArranged(first, second, 0.5), "arranged Notepad and File Explorer")
    if FileExist(A_WinDir "\System32\mspaint.exe") {
        OpenPalette(palette, "after Write arranged Notepad and Explorer")
        SendEvent("paint")
        WaitFor(() => ControlGetItems("ListBox1", palette).Length = 1, "stock Sketch search")
        SendEvent("{Enter}")
        WaitFor(() => !WinExist(palette), "stock Sketch selection")
        paint := WinWait("ahk_exe mspaint.exe",, 6)
        Assert(paint, "Paint is present")
        WaitFor(() => IsArranged(paint, second, 0.5), "arranged Paint and reused File Explorer")
        FileAppend("stock Sketch ok" Chr(10), "*", "UTF-8-RAW")
    } else {
        FileAppend("stock Sketch skipped (Paint unavailable)" Chr(10), "*", "UTF-8-RAW")
    }
    FileAppend("stock workspace ok" Chr(10), "*", "UTF-8-RAW")
}

OpenPalette(palette, step) {
    SendEvent("{Ctrl down}{Alt down}{Space}{Alt up}{Ctrl up}")
    Assert(WinWaitActive(palette,, 12), "active palette after global hotkey " step ", visible=" WinExist(palette))
}

IsArranged(leftHandle, rightHandle, split := 0.333) {
    MonitorGetWorkArea(MonitorGetPrimary(), &left, &top, &right, &bottom)
    middle := left + Round((right - left) * split)
    return HasBounds(leftHandle, left, top, middle - left, bottom - top)
        && HasBounds(rightHandle, middle, top, right - middle, bottom - top)
}

HasBounds(handle, x, y, w, h) {
    WinGetPos(&actualX, &actualY, &actualW, &actualH, "ahk_id " handle)
    return actualX = x && actualY = y && actualW = w && actualH = h
}

EqualRows(actual, expected) {
    if actual.Length != expected.Length {
        return false
    }
    for index, label in expected {
        if actual[index] != label {
            return false
        }
    }
    return true
}

WaitFor(predicate, description) {
    deadline := A_TickCount + 3500
    while A_TickCount < deadline {
        try {
            if predicate.Call() {
                return
            }
        } catch OSError, TargetError {
            ; A listbox read can race with a refresh between Windows messages.
        }
        Sleep(40)
    }
    Assert(predicate.Call(), description)
}

Assert(condition, description) {
    if !condition {
        throw Error("Failed: " description)
    }
}
