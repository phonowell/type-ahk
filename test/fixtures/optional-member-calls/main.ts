import { FileAppend } from 'type-ahk/ahk'
import { optionalMemberCalls } from './scenario.ts'

async function main(): Promise<void> {
  FileAppend(await optionalMemberCalls(), '*', 'UTF-8-RAW')
}

main()
