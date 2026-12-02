import { FileAppend } from 'type-ahk/ahk'
import { iterationProtocols } from './scenario.ts'

async function main(): Promise<void> {
  FileAppend(await iterationProtocols(), '*', 'UTF-8-RAW')
}

main()
