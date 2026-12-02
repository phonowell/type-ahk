import * as ahk from 'type-ahk/ahk'
import * as workspace from './public.js'
import { state } from './shared.js'
import { type Title } from './types.js'

const first: Title = workspace.state
workspace.update()
ahk.FileAppend(first + ' ' + state + ' ' + workspace.state + '\n', '*', 'UTF-8-RAW')
