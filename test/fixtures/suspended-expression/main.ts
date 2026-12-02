import { FileAppend } from 'type-ahk/ahk'
import { asyncExpression, yieldExpression } from './scenario.ts'

async function main(): Promise<void> {
  FileAppend(await asyncExpression() + '/' + yieldExpression(), '*', 'UTF-8-RAW')
}

main()
