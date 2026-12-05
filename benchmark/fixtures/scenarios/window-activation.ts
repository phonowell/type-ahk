import { A_ScriptDir, FileRead, Gui, WinActivate, WinExist, WinGetTitle } from 'type-ahk/ahk'
import { BenchNow, BenchReport } from '../clock.ahk'
import { ScenarioFinish } from './host.ahk'
import { ScenarioSetupWindows, ScenarioWaitActive } from './native.ahk'

ScenarioSetupWindows()
const first = new Gui('', 'type-ahk benchmark A')
const second = new Gui('', 'type-ahk benchmark B')
first.Show('NA x50 y50 w220 h100')
second.Show('NA x300 y50 w220 h100')
const titles = FileRead(A_ScriptDir + '\\sample\\input.txt', 'UTF-8').split('\n')
const output: string[] = []
const started = BenchNow()
try {
  for (const title of titles) {
    const hwnd = WinExist(title)
    if (hwnd !== first.Hwnd && hwnd !== second.Hwnd) throw new Error('Unexpected fixture window')
    WinActivate(hwnd)
    ScenarioWaitActive(hwnd)
    output.push(WinGetTitle(hwnd))
  }
  BenchReport('dispatch', BenchNow() - started)
} finally {
  first.Destroy()
  second.Destroy()
}
ScenarioFinish(output.join('\n'))
