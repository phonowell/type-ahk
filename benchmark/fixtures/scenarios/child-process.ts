import { A_ComSpec, A_ScriptDir, FileRead, RunWait } from 'type-ahk/ahk'
import { ScenarioFinish } from './host.ahk'

const sample = A_ScriptDir + '\\sample'
const plan = FileRead(sample + '\\input.txt', 'UTF-8').split('\n')
const output: string[] = []
for (const args of plan) {
  const code = RunWait('"' + A_ComSpec + '" /d /q /c child.cmd ' + args + ' > child.out', sample, 'Hide')
  output.push(FileRead(sample + '\\child.out', 'UTF-8').trim() + '\t' + code)
}
ScenarioFinish(output.join('\n'))
