import * as ahk from 'type-ahk/ahk'
import * as workspace from './public.js'
import { state } from './shared.js'
import { type Title } from './types.js'

const first: Title = workspace.state
workspace.update()
ahk.FileAppend(first + ' ' + state + ' ' + workspace.state + '\n', '*', 'UTF-8-RAW')
const meta = import.meta as ImportMeta & { note?: string }
meta.note = 'entry'
const foreign = workspace.readMetadata() as ImportMeta & { note?: string }
ahk.FileAppend(`${meta === import.meta}|${foreign === workspace.readMetadata()}|${foreign !== meta}|` +
  `${Object.getPrototypeOf(meta) === null}|${meta.note}|${foreign.note}\n`, '*', 'UTF-8-RAW')
