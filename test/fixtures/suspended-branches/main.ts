import { FileAppend } from 'type-ahk/ahk'
import { asyncBranches, generatorBranches } from './scenario.ts'

async function main() {
  FileAppend(await asyncBranches() + '/' + generatorBranches(), '*', 'UTF-8-RAW')
}

main()
