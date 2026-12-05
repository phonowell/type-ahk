import { A_ScriptDir, FileRead, Gui, Sleep } from 'type-ahk/ahk'
import { BenchNow, BenchReport } from '../clock.ahk'
import { ScenarioFinish } from './host.ahk'
import { ScenarioPostClick } from './native.ahk'

const panel = new Gui('', 'type-ahk benchmark controls')
const status = panel.AddText('w100', '0')
const plus = panel.AddButton('', 'Plus')
const minus = panel.AddButton('', 'Minus')
let value = 0
let delivered = 0
function update(step: number): void {
  value += step
  status.Text = String(value)
  delivered++
}
plus.OnEvent('Click', () => update(1))
minus.OnEvent('Click', () => update(-1))
panel.Show('NA x50 y50')
const actions = FileRead(A_ScriptDir + '\\sample\\input.txt', 'UTF-8').split('\n')
const output: string[] = []
const started = BenchNow()
try {
  for (const action of actions) {
    const expected = delivered + 1
    const deadline = BenchNow() + 1000
    ScenarioPostClick(action === 'plus' ? plus.Hwnd : minus.Hwnd)
    while (delivered < expected && BenchNow() < deadline) Sleep(-1)
    if (delivered !== expected) throw new Error('Unexpected GUI event count')
    output.push(status.Text)
  }
  Sleep(-1)
  if (delivered !== actions.length) throw new Error('Duplicate GUI event')
  BenchReport('dispatch', BenchNow() - started)
} finally {
  panel.Destroy()
}
ScenarioFinish(output.join('\n'))
