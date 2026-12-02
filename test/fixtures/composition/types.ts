import { FileAppend } from 'type-ahk/ahk'

export type Title = string
FileAppend('type-only module must not initialize\n', '*', 'UTF-8-RAW')
