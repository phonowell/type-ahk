import { FileAppend } from 'type-ahk/ahk'
import * as state from './state.ts'
import { shared } from './namespace-merged.ts'

FileAppend(shared === state ? 'same' : 'different', '*', 'UTF-8-RAW')
