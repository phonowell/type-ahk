import { A_ScriptDir, FileAppend, FileRead, NumGet } from 'type-ahk/ahk'
import { runtimeData } from './scenario.js'

FileAppend(runtimeData(), '*', 'UTF-8-RAW')

const source = FileRead(A_ScriptDir + '\\runtime-data.bin', 'RAW')
const buffer = new ArrayBuffer(source.Size)
const bytes = new Uint8Array(buffer)
for (let index = 0; index < source.Size; index++) bytes[index] = NumGet(source, index, 'UChar')
const header = new DataView(buffer)
FileAppend('\n' + header.getUint16(0) + '/' + header.getUint32(2, true) + '/' + header.getFloat32(6), '*', 'UTF-8-RAW')
