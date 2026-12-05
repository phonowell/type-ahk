import { A_ScriptDir, FileRead } from 'type-ahk/ahk'
import { ScenarioFinish } from './host.ahk'

const input = FileRead(A_ScriptDir + '\\sample\\input.txt', 'UTF-8')
const counts = new Map<string, number>()
let rejected = 0
for (const line of input.split('\n')) {
  const fields = line.split('\t')
  const level = fields[0]!.trim().toUpperCase()
  if (fields.length !== 3 || (level !== 'INFO' && level !== 'WARN' && level !== 'ERROR')) {
    rejected++
    continue
  }
  const key = level + '\t' + fields[1]!.trim()
  counts.set(key, (counts.get(key) ?? 0) + 1)
}
const output = ['rejected\t' + String(rejected)]
for (const [key, count] of counts) {
  output.push(key + '\t' + String(count))
}
ScenarioFinish(output.join('\n'))
