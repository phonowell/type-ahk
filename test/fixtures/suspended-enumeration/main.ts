import { FileAppend } from 'type-ahk/ahk'
import { enumerateAsync, enumerateGenerator } from './scenario.ts'

async function main() {
  const asynchronous = await enumerateAsync()
  FileAppend(enumerateGenerator() + '/' + asynchronous, '*', 'UTF-8-RAW')
}

main()
