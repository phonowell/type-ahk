import { FileAppend } from 'type-ahk/ahk'

FileAppend('initialized once\n', '*', 'UTF-8-RAW')
let state = 'before'

export function readMetadata() { return import.meta }

function change(): void {
  state = 'after'
}

export { change, state }
