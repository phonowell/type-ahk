import { FileRead } from 'type-ahk/ahk'
export function failAtRuntime(): number {
  FileRead('')
  return 0
}
