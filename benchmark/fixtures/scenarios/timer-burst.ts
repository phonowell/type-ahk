import { A_ScriptDir, FileRead, SetTimer } from 'type-ahk/ahk'
import { BenchNow, BenchReport } from '../clock.ahk'
import { ScenarioFinish } from './host.ahk'

const delays = FileRead(A_ScriptDir + '\\sample\\input.txt', 'UTF-8').split('\n')
const hits = new Array<number>(delays.length)
let remaining = delays.length
const started = BenchNow()
function schedule(index: number, delay: number): void {
  SetTimer(() => {
    hits[index] = (hits[index] ?? 0) + 1
    remaining--
    if (remaining === 0) {
      BenchReport('dispatch', BenchNow() - started)
      ScenarioFinish(hits.join(','))
    }
  }, -delay)
}
for (let index = 0; index < delays.length; index++) {
  schedule(index, Number(delays[index]))
}
