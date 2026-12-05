import { A_ScriptDir, FileRead } from 'type-ahk/ahk'
import { ScenarioFinish } from './host.ahk'
import { ScenarioHttpGet } from './native.ahk'

const sample = A_ScriptDir + '\\sample'
const endpoint = FileRead(sample + '\\endpoint.txt', 'UTF-8')
const output: string[] = []
for (const id of FileRead(sample + '\\input.txt', 'UTF-8').split('\n')) {
  output.push(ScenarioHttpGet(endpoint + '/' + id))
}
ScenarioFinish(output.join('\n'))
