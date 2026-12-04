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

export function installSourcePackages(root) {
  function put(name, content) {
    const file = join(root, name)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, content)
    return file
  }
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
  pnpm(join(root, 'text'), ['pack', '--pack-destination', '..'])
  pnpm(join(root, 'toolkit'), ['pack', '--pack-destination', '..'])
  put('consumer/package.json', '{"name":"consumer","type":"module","private":true}')
  put('consumer/pnpm-workspace.yaml', [
    'overrides:',
    '  "@type-ahk-fixture/text": "file:../type-ahk-fixture-text-1.0.0.tgz"',
    '',
  ].join('\n'))
  pnpm(join(root, 'consumer'), ['add', '--offline', '--ignore-scripts', '../type-ahk-fixture-toolkit-1.0.0.tgz'])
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
