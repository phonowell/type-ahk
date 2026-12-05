import { A_ScriptDir } from 'type-ahk/ahk'
import { ScenarioFinish } from './host.ahk'
import { ScenarioListFiles } from './native.ahk'

const rows = ScenarioListFiles(A_ScriptDir + '\\sample\\tree')
ScenarioFinish(rows.sort().join('\n'))
