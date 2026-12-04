import {
  Buffer, DllCall, MonitorGet, MonitorGetCount, MonitorGetPrimary, MonitorGetWorkArea, NumGet, outNumber,
  Run, WinExist, WinGetMinMax, WinMove, WinRestore, WinWait,
} from 'type-ahk/ahk'

export function workArea(monitor: number) {
  const left = outNumber(), top = outNumber(), right = outNumber(), bottom = outNumber()
  MonitorGetWorkArea(monitor, left, top, right, bottom)
  return { left: left.value!, top: top.value!, right: right.value!, bottom: bottom.value! }
}

export function ChooseWorkspaceMonitor(): number {
  const point = new Buffer(8)
  if (DllCall('GetCursorPos', 'Int', ['Ptr', point])) {
    const x = NumGet(point, 0, 'Int')
    const y = NumGet(point, 4, 'Int')
    const count = MonitorGetCount()
    const left = outNumber(), top = outNumber(), right = outNumber(), bottom = outNumber()
    for (let monitor = 1; monitor <= count; monitor++) {
      MonitorGet(monitor, left, top, right, bottom)
      if (x >= left.value! && x < right.value! && y >= top.value! && y < bottom.value!) return monitor
    }
  }
  return MonitorGetPrimary()
}

export function ArrangeWindow(command: string, selector: string, monitor: number,
  x: number, y: number, width: number, height: number): boolean {
  if (x < 0 || y < 0 || width <= 0 || height <= 0 || x + width > 1 || y + height > 1) return false
  try {
    const bounds = workArea(monitor)
    const workWidth = bounds.right - bounds.left
    const workHeight = bounds.bottom - bounds.top
    const targetLeft = bounds.left + Math.round(x * workWidth)
    const targetTop = bounds.top + Math.round(y * workHeight)
    const targetWidth = bounds.left + Math.round((x + width) * workWidth) - targetLeft
    const targetHeight = bounds.top + Math.round((y + height) * workHeight) - targetTop
    if (targetWidth < 1 || targetHeight < 1) return false
    let handle = WinExist(selector)
    if (!handle) {
      Run(command)
      handle = WinWait(selector, '', 5)
    }
    if (!handle) return false
    if (WinGetMinMax(handle)) WinRestore(handle)
    WinMove(targetLeft, targetTop, targetWidth, targetHeight, handle)
    return true
  } catch {
    return false
  }
}
