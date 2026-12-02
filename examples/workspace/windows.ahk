ArrangeWindow(command, selector, side) {
    try {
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
        MonitorGetWorkArea(MonitorGetPrimary(), &left, &top, &right, &bottom)
        middle := left + (right - left) // 2
        if side = "left" {
            WinMove(left, top, middle - left, bottom - top, window)
        } else {
            WinMove(middle, top, right - middle, bottom - top, window)
        }
        return true
    } catch {
        return false
    }
}
