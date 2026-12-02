import { FileAppend } from 'type-ahk/ahk'
import { asyncDisposal } from './scenario.ts'

async function main(): Promise<void> {
  FileAppend(await asyncDisposal(), '*', 'UTF-8-RAW')
}

main()
