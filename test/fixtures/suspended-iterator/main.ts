import { FileAppend } from 'type-ahk/ahk'
import { suspendedIterator } from './scenario.ts'

async function main(): Promise<void> {
  const result = await suspendedIterator()
  FileAppend(result, '*', 'UTF-8-RAW')
}

main()
