import { FileAppend } from 'type-ahk/ahk'
import { asyncExceptions } from './scenario.ts'

async function main(): Promise<void> {
  const result = await asyncExceptions()
  FileAppend(result, '*', 'UTF-8-RAW')
}

main()
