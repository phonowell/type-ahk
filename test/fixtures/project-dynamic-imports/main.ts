import { FileAppend } from 'type-ahk/ahk'
import { projectDynamicImports } from './scenario.ts'

FileAppend(await projectDynamicImports(), '*')
