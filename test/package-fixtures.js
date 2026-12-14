import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

export function pnpm(cwd, args) {
  const runner = process.env.npm_execpath
  const options = { cwd, encoding: 'utf8', timeout: 60_000 }
  const result = runner && /\.[cm]?js$/i.test(runner)
    ? spawnSync(process.execPath, [runner, ...args], options)
    : spawnSync('pnpm', args, { ...options, shell: process.platform === 'win32' })
  assert.equal(result.status, 0, [result.error?.message, result.stdout, result.stderr].filter(Boolean).join('\n'))
}

function fixtureWriter(root) {
  return function put(name, content) {
    const file = join(root, name)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, content)
    return file
  }
}

function installToolkit(root, put, prefix) {
  pnpm(join(root, 'text'), ['pack', '--pack-destination', '..'])
  pnpm(join(root, 'toolkit'), ['pack', '--pack-destination', '..'])
  put('consumer/package.json', '{"name":"consumer","type":"module","private":true}')
  put('consumer/pnpm-workspace.yaml', `overrides:
  "@type-ahk-fixture/${prefix}text": "file:../type-ahk-fixture-${prefix}text-1.0.0.tgz"
`)
  pnpm(join(root, 'consumer'), ['add', '--offline', '--ignore-scripts', `../type-ahk-fixture-${prefix}toolkit-1.0.0.tgz`])
}

export function installSourcePackages(root) {
  const put = fixtureWriter(root)
  put('text/package.json', JSON.stringify({
    name: '@type-ahk-fixture/text', version: '1.0.0', type: 'module',
    exports: './index.ts', files: ['index.ts'],
  }))
  put('text/index.ts', `
import { FileAppend } from 'type-ahk/ahk'
FileAppend('text loaded\\n', '*')
export function label(text: string): string { return '[' + text + ']' }
`)
  put('toolkit/package.json', JSON.stringify({
    name: '@type-ahk-fixture/toolkit', version: '1.0.0', type: 'module',
    exports: { '.': './index.ts', './member': './member.ts', './lazy': './lazy.ts' },
    files: ['*.ts', 'native.ahk'],
    dependencies: { '@type-ahk-fixture/text': '1.0.0' },
  }))
  put('toolkit/index.ts', "export { announce } from './member.js'")
  put('toolkit/member.ts', `
import { label } from '@type-ahk-fixture/text'
import { PackageEcho } from './native.ahk'
export function announce(text: string): void { PackageEcho(label(text)) }
`)
  put('toolkit/lazy.ts', `
import { FileAppend } from 'type-ahk/ahk'
FileAppend('lazy loaded\\n', '*')
export const value = 'lazy'
`)
  put('toolkit/native.d.ahk.ts', 'export declare function PackageEcho(text: string): void')
  put('toolkit/native.ahk', 'PackageEcho(text) {\n    FileAppend(text . "`n", "*")\n}')
  installToolkit(root, put, '')
  const entry = put('consumer/src/main.ts', `
import { FileAppend } from 'type-ahk/ahk'
import { announce } from '@type-ahk-fixture/toolkit'
import { announce as announceAgain } from '@type-ahk-fixture/toolkit/member'
if (announce !== announceAgain) throw new Error('Package module identity changed')
announce('root')
announceAgain('subpath')
const specifier = '@type-ahk-fixture/toolkit/lazy'
const lazy = await import(specifier)
const again = await import('@type-ahk-fixture/toolkit/lazy')
if (lazy !== again) throw new Error('Lazy module identity changed')
FileAppend(again.value + '\\n', '*')
`)
  return { entry, expected: 'text loaded\n[root]\n[subpath]\nlazy loaded\nlazy\n' }
}

export function installJavaScriptPackages(root) {
  const put = fixtureWriter(root)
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
  installToolkit(root, put, 'js-')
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
