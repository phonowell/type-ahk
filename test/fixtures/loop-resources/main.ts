import { FileAppend } from 'type-ahk/ahk'
import { loopResources } from './scenario.ts'

async function main(): Promise<void> {
  FileAppend(await loopResources(), '*', 'UTF-8-RAW')
}

main()
