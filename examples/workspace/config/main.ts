import { A_ScriptDir, DllCall, FileAppend, FileDelete, FileExist, FileMove, FileRead } from 'type-ahk/ahk'

interface WorkspaceEntry {
  id: string
  label: string
  enabled: boolean
}

const path = A_ScriptDir + '\\workspaces.json'
const entries = JSON.parse(FileRead(path, 'UTF-8')) as WorkspaceEntry[]
if (!Array.isArray(entries) || entries.some(entry => {
  return !entry || typeof entry.id !== 'string' || typeof entry.label !== 'string' || typeof entry.enabled !== 'boolean'
})) {
  throw new TypeError('Expected workspaces.json to contain entries with id, label and enabled fields.')
}
const active = entries.filter(entry => entry.enabled).toSorted((left, right) => {
  return left.label < right.label ? -1 : left.label > right.label ? 1 : 0
})
const temporary = path + '.' + DllCall('GetCurrentProcessId', 'UInt') + '.tmp'
try {
  if (FileExist(temporary)) FileDelete(temporary)
  FileAppend(JSON.stringify(active, undefined, 2) + '\n', temporary, 'UTF-8-RAW')
  FileMove(temporary, path, true)
} finally {
  try { FileDelete(temporary) } catch {}
}
FileAppend(active.map(entry => entry.id).join(',') + '\n', '*', 'UTF-8-RAW')
