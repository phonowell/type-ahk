ChooseWorkspaceMonitor() {
    point := Buffer(8)
    if DllCall("GetCursorPos", "Ptr", point) {
        x := NumGet(point, 0, "Int")
        y := NumGet(point, 4, "Int")
        Loop MonitorGetCount() {
            MonitorGet(A_Index, &left, &top, &right, &bottom)
            if x >= left && x < right && y >= top && y < bottom {
                return A_Index
            }
        }
    }
    return MonitorGetPrimary()
}

ArrangeWindow(command, selector, monitor, x, y, width, height) {
    if x < 0 || y < 0 || width <= 0 || height <= 0 || x + width > 1 || y + height > 1 {
        return false
    }
    try {
        MonitorGetWorkArea(Integer(monitor), &left, &top, &right, &bottom)
        workWidth := right - left
        workHeight := bottom - top
        targetLeft := left + Round(x * workWidth)
        targetTop := top + Round(y * workHeight)
        targetWidth := left + Round((x + width) * workWidth) - targetLeft
        targetHeight := top + Round((y + height) * workHeight) - targetTop
        if targetWidth < 1 || targetHeight < 1 {
            return false
        }
        handle := WinExist(selector)
        if !handle {
            Run(command)
            handle := WinWait(selector,, 5)
        }
        if !handle {
            return false
        }
        window := "ahk_id " handle
        if WinGetMinMax(window) {
            WinRestore(window)
        }
        WinMove(targetLeft, targetTop, targetWidth, targetHeight, window)
        return true
    } catch {
        return false
    }
}
