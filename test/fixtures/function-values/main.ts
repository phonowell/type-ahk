import { ExitApp, FileAppend } from 'type-ahk/ahk'
import { ApplySteps } from './bridge.ahk'

function createCounter(start: number): (step: number) => number {
  let count = start
  return (step) => {
    count = count + step
    return count
  }
}

const first = createCounter(10)
const second = createCounter(20)
const triple = (value: number) => value * 3

if (ApplySteps(second) !== 25 || ApplySteps(first) !== 15 || second(3) !== 28 ||
    ApplySteps((delta) => triple(delta)) !== 9) {
  ExitApp(4)
}
FileAppend('arrow values ok\n', '*', 'UTF-8-RAW')
ExitApp()
