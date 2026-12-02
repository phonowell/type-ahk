import { FileAppend } from 'type-ahk/ahk'
import { loopClosures } from './scenario.ts'

async function main(): Promise<void> {
  FileAppend(await loopClosures(), '*', 'UTF-8-RAW')
}

main()
