import { FileAppend } from 'type-ahk/ahk'
import { thenables } from './scenario.ts'

async function main(): Promise<void> {
  FileAppend(await thenables(), '*', 'UTF-8-RAW')
}

main()
