import { FileAppend } from 'type-ahk/ahk'
import { computedImport } from './scenario.ts'

async function main(): Promise<void> {
  FileAppend(await computedImport(), '*', 'UTF-8-RAW')
}
main()
