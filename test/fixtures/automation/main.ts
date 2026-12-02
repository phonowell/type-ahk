import {
  A_ScriptDir as directory, A_ScreenWidth, A_TickCount, ExitApp, FileAppend, FileRead,
  InStr as find, Sleep, StrLen, WinActivate, WinExist, WinGetMinMax, WinGetTitle, WinMove, WinWait,
} from 'type-ahk/ahk'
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
FileAppend('native API ok\n', '*', 'UTF-8-RAW')
ExitApp(0)
