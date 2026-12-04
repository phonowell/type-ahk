import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pnpm } from './source-packages.js'

export function installJavaScriptPackages(root) {
  function put(name, content) {
    const file = join(root, name)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, content)
    return file
  }
  put('text/package.json', JSON.stringify({
    name: '@type-ahk-fixture/js-text', version: '1.0.0', type: 'module', exports: './index.js',
  }))
  put('text/index.js', 'export const format = text => "[" + text + "]"\n')
  put('toolkit/package.json', JSON.stringify({
    name: '@type-ahk-fixture/js-toolkit', version: '1.0.0', type: 'module',
    exports: {
      '.': { types: './index.d.ts', import: './index.js' },
      './node-only': { types: './node.d.ts', import: './node.js' },
    },
    dependencies: { '@type-ahk-fixture/js-text': '1.0.0' },
  }))
  put('toolkit/index.js', `import { format } from '@type-ahk-fixture/js-text'
let reads = 0
export function next(input) {
  if (input.fail) throw new Error('fixture JS error')
  return { text: format(input.text), count: ++reads, data: [true, null, input.extra] }
}
export default () => reads
`)
  put('toolkit/index.d.ts', `export function next(input: { text: string; extra?: number; fail?: boolean }): {
  text: string; count: number; data: [boolean, null, number | undefined]
}
export default function reads(): number
`)
  put('toolkit/node.js', "import { readFileSync } from 'node:fs'\nexport const read = () => readFileSync('missing')\n")
  put('toolkit/node.d.ts', 'export function read(): string\n')
  pnpm(join(root, 'text'), ['pack', '--pack-destination', '..'])
  pnpm(join(root, 'toolkit'), ['pack', '--pack-destination', '..'])
  put('consumer/package.json', '{"name":"consumer","type":"module","private":true}')
  put('consumer/pnpm-workspace.yaml', `overrides:
  "@type-ahk-fixture/js-text": "file:../type-ahk-fixture-js-text-1.0.0.tgz"
`)
  pnpm(join(root, 'consumer'), ['add', '--offline', '--ignore-scripts', '../type-ahk-fixture-js-toolkit-1.0.0.tgz'])
  put('consumer/local.js', `import { next } from '@type-ahk-fixture/js-toolkit'
/** @param {string} text */
export default function local(text) {
  return /窗口/.test(text) ? next({ text }).text : 'missing text'
}
`)
  put('consumer/preferred.ts', "export const source = () => 'TypeScript'\n")
  put('consumer/preferred.js', "export const source = () => 'wrong JavaScript'\n")
  const entry = put('consumer/main.ts', `import { FileAppend } from 'type-ahk/ahk'
import reads, { next } from '@type-ahk-fixture/js-toolkit'
import local from './local.js'
import { source } from './preferred.js'
const first = next({ text: '窗口' })
const second = next({ text: 'next', extra: 4 })
let caught = false
try { next({ text: '', fail: true }) } catch (error) {
  caught = error instanceof Error && error.message === 'fixture JS error'
}
FileAppend(\`\${first.text}/\${first.count}/\${first.data[0]}/\${first.data[1]}/\${first.data[2]}/\${second.data[2]}/\${reads()}/\${caught}/\${local('本地窗口')}/\${reads()}/\${source()}\`, '*', 'UTF-8-RAW')
`)
  const invalid = put('consumer/invalid.ts', `import reads from '@type-ahk-fixture/js-toolkit'
import { read } from '@type-ahk-fixture/js-toolkit/node-only'
reads()
read()
`)
  return { entry, invalid, expected: '[窗口]/1/true/null/undefined/4/2/true/[本地窗口]/3/TypeScript' }
}
