import { readFileSync } from 'node:fs'

const workspaceNames = ['main.ts', 'catalog.ts', 'palette.d.ahk.ts', 'windows.d.ahk.ts', 'palette.ahk', 'windows.ahk']

export const workspace = {
  entry: 'main.ts',
  files: Object.fromEntries(workspaceNames.map((name) => [
    name, readFileSync(new URL('../examples/workspace/' + name, import.meta.url), 'utf8'),
  ])),
}
