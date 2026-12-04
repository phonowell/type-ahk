import {
  A_ScriptDir as directory, A_ScreenWidth, A_TickCount, ExitApp, FileAppend, FileRead,
  A_ComSpec, Buffer, ControlClick, DllCall, Gui, InStr as find, MonitorGet, MonitorGetPrimary, MonitorGetWorkArea,
  NumGet, outNumber, ProcessExist,
  RunWait, Sleep, StrLen, WinActivate, WinExist, WinGetMinMax,
  WinGetTitle, WinMove, WinWait,
} from 'type-ahk/ahk'
import type { GuiControl } from 'type-ahk/ahk'
import { AutomationFixtureMoved, ShowAutomationFixture } from './window.ahk'

const payload = directory + '\\native payload.txt'
FileAppend('Hello 窗口', payload, 'UTF-8-RAW')
const contents = FileRead(payload, 'UTF-8')
const started = A_TickCount
Sleep(30)
if (find(contents, '窗口', false, 1, 1) !== 7 || StrLen(contents) !== 8 ||
    A_ScreenWidth <= 0 || A_TickCount < started) {
  ExitApp(2)
}

ShowAutomationFixture()
const handle = WinWait('Type AHK automation fixture', '', 1)
if (handle <= 0 || WinExist(handle) !== handle || WinGetMinMax(handle) !== 0) {
  ExitApp(3)
}
WinMove(20, 40, 320, 180, handle)
WinActivate(handle)
if (WinGetTitle(handle) !== 'Type AHK automation fixture' || !AutomationFixtureMoved(handle)) {
  ExitApp(4)
}

function shellExit(code: number): number {
  return RunWait(`"${A_ComSpec}" /d /c exit /b ${code}`, directory, 'Hide')
}

if (shellExit(0) !== 0 || shellExit(7) !== 7) ExitApp(5)
try {
  RunWait(`"${directory}\\type-ahk-missing-command.exe"`)
  ExitApp(6)
} catch (error) {
  if (error === undefined) ExitApp(7)
}

const panel = new Gui('', 'Type AHK typed GUI fixture')
const field = panel.AddEdit('', 'before')
const button = panel.AddButton('', 'OK')
let clicks = 0
const clicked = (control: GuiControl) => {
  if (control !== button) ExitApp(8)
  field.Value = 'after'
  clicks++
}
button.OnEvent('Click', clicked)
panel.Show()
ControlClick(button.Hwnd, panel.Hwnd)
const startClick = A_TickCount
while (clicks === 0 && A_TickCount < startClick + 1500) Sleep(20)
if (field.Value !== 'after' || clicks !== 1) ExitApp(9)
button.OnEvent('Click', clicked, 0)
ControlClick(button.Hwnd, panel.Hwnd)
Sleep(100)
if (clicks !== 1) ExitApp(10)
panel.Destroy()
const left = outNumber()
const top = outNumber()
const right = outNumber()
const bottom = outNumber()
const primary = MonitorGetPrimary()
const rightOnly = outNumber()
if (MonitorGet(primary, undefined, undefined, rightOnly) !== primary || rightOnly.value === undefined) ExitApp(15)
if (left.value !== undefined || MonitorGet(primary, left, top, right, bottom) !== primary) ExitApp(11)
const width = right.value! - left.value!
const height = bottom.value! - top.value!
if (MonitorGetWorkArea(primary, left, top, right, bottom) !== primary ||
    width <= 0 || height <= 0 || right.value! <= left.value! || bottom.value! <= top.value!) ExitApp(12)
const point = new Buffer(8)
const cursorResult = DllCall('GetCursorPos', 'Int', ['Ptr', point])
if (!cursorResult || !Number.isFinite(NumGet(point, 0, 'Int')) || !Number.isFinite(NumGet(point, 4, 'Int'))) ExitApp(13)
const kernel = DllCall('GetModuleHandleW', 'Ptr', ['WStr', 'kernel32.dll'])
const processId = DllCall('GetProcAddress', 'Ptr', ['Ptr', kernel], ['AStr', 'GetCurrentProcessId'])
if (DllCall(processId, 'UInt') !== ProcessExist()) ExitApp(14)
FileAppend('native API ok\n', '*', 'UTF-8-RAW')
ExitApp(0)
