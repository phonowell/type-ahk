import { readFileSync } from 'node:fs'

export const hotkey = {
  entry: 'preview.ts',
  files: {
    'preview.ts': [
      "import { Hotkey, MsgBox } from 'type-ahk/ahk'",
      '',
      "const message = 'Hello from TypeScript'",
      "Hotkey('^!F11', () => MsgBox(message))",
      '',
    ].join('\n'),
  },
}

const workspaceNames = ['main.ts', 'catalog.ts', 'palette.d.ahk.ts', 'windows.d.ahk.ts', 'palette.ahk', 'windows.ahk']

export const workspace = {
  entry: 'main.ts',
  files: Object.fromEntries(workspaceNames.map((name) => [
    name, readFileSync(new URL('../examples/workspace/' + name, import.meta.url), 'utf8'),
  ])),
}
