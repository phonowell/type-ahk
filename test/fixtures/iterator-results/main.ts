import { FileAppend } from 'type-ahk/ahk'
import { iteratorResults } from './scenario.ts'

async function main(): Promise<void> {
  FileAppend(await iteratorResults(), '*', 'UTF-8-RAW')
}

main()
