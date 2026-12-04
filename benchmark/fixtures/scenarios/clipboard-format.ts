import { A_ScriptDir, FileRead } from 'type-ahk/ahk'
import { ScenarioClipboard, ScenarioFinish } from './host.ahk'

function format(input: string): string {
  const output: string[] = []
  for (const line of input.split('\n')) {
    const fields = line.split('\t')
    if (fields.length === 3)
      output.push(fields[0]!.trim() + ' | ' + fields[1]!.trim() + ' | ' + fields[2]!.trim())
  }
  return output.join('\r\n')
}
const input = FileRead(A_ScriptDir + '\\sample\\input.txt', 'UTF-8')
ScenarioFinish(ScenarioClipboard(input, format))
