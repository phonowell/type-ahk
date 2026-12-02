import { FileAppend } from 'type-ahk/ahk'
import { scenario } from './scenario.ts'

async function main(): Promise<void> {
  FileAppend(await scenario(), '*', 'UTF-8-RAW')
}

main()
