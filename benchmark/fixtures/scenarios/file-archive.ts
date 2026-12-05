import { A_ScriptDir, FileMove, FileRead } from 'type-ahk/ahk'
import { ScenarioDirectory, ScenarioFinish } from './host.ahk'

const sample = A_ScriptDir + '\\sample'
const names = FileRead(sample + '\\input.txt', 'UTF-8').split('\n')
ScenarioDirectory(sample + '\\archive\\text')
ScenarioDirectory(sample + '\\archive\\data')
for (const name of names) {
  const bucket = name.endsWith('.txt') ? 'text' : 'data'
  FileMove(sample + '\\inbox\\' + name, sample + '\\archive\\' + bucket + '\\' + name)
}
ScenarioFinish(String(names.length))
