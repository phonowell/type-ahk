import { FileAppend } from 'type-ahk/ahk'
import { asyncGenerators } from './scenario.ts'

async function main(): Promise<void> {
  FileAppend(await asyncGenerators(), '*', 'UTF-8-RAW')
}

main()
