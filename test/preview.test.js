import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { unzipSync } from 'fflate'
import { exportScript } from '../preview/archive.js'
import { readFolder, readProjectSnapshot } from '../preview/project.js'
import { openPlayground } from './playground.js'
import { installSourcePackages } from './package-fixtures.js'

const buildFile = fileURLToPath(new URL('../preview/build.js', import.meta.url))
const build = spawnSync(process.execPath, [buildFile], { encoding: 'utf8' })
assert.equal(build.status, 0, build.stderr)
const { example: previewExample, compile: compilePreview, query: queryEditor } = openPlayground()

test('PK1, PK3 pnpm-installed packages compile on disk and in an offline snapshot', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'type-ahk-packages-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const { entry } = installSourcePackages(root)
  const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url))
  const build = (...args) => spawnSync(process.execPath, [cli, entry, ...args], { encoding: 'utf8' })
  const compiled = build()
  assert.equal(compiled.status, 0, compiled.stderr)
  const captured = build('--preview-project')
  assert.equal(captured.status, 0, captured.stderr)
  const snapshot = readFileSync(entry.replace(/\.ts$/, '.preview.json'), 'utf8')
  const project = await readProjectSnapshot({ size: Buffer.byteLength(snapshot), text: async () => snapshot })
  const result = compilePreview(project)
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.equal(result.code, readFileSync(entry.replace(/\.ts$/, '.ahk'), 'utf8').slice(1))
  assert.equal((result.code.match(/^#Include /gm) ?? []).length, 1)
  const position = project.files[project.entry].indexOf("announce('root')")
  const definition = queryEditor(project, 'definition', project.entry, position)
  assert.match(definition.file, /node_modules\/.+\/member\.ts$/)
  const archive = unzipSync(exportScript(project, result.code).bytes)
  assert.equal(Object.keys(archive).filter((path) => path.endsWith('/native.ahk')).length, 1)
  assert.ok(archive[project.entry.replace(/\.ts$/, '.ahk')])
  const config = join(root, 'consumer', 'package.json')
  const before = readFileSync(config, 'utf8')
  const overwrite = build('--preview-project', '-o', config)
  assert.equal(overwrite.status, 1)
  assert.match(overwrite.stderr, /snapshot would overwrite a project input/)
  assert.equal(readFileSync(config, 'utf8'), before)
})

test('PK3 snapshots resolve relative imports beside a linked entry file', { skip: process.platform === 'win32' }, (t) => {
  const root = mkdtempSync(join(tmpdir(), 'type-ahk-linked-entry-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(join(root, 'app'))
  const target = join(root, 'shared.ts')
  const entry = join(root, 'app', 'main.ts')
  writeFileSync(target, 'import { value } from "./local.js"\nexport const result = value')
  writeFileSync(join(root, 'app', 'local.ts'), 'export const value = "local to entry"')
  symlinkSync(target, entry)
  const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url))
  const capture = spawnSync(process.execPath, [cli, entry, '--preview-project'], { encoding: 'utf8' })
  assert.equal(capture.status, 0, capture.stderr)
  const project = JSON.parse(readFileSync(entry.replace(/\.ts$/, '.preview.json'), 'utf8'))
  const result = compilePreview(project)
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.match(result.code, /local to entry/)
})

test('P2, P3 preview returns CLI-equivalent code and source diagnostics', (t) => {
  const preview = (source) => compilePreview({ entry: 'preview.ts', files: { 'preview.ts': source } })
  const root = mkdtempSync(join(tmpdir(), 'type-ahk-preview-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const entry = join(root, 'sample.ts')
  const source = 'import { MsgBox } from "type-ahk/ahk"\nMsgBox("P3 ✓")\n'
  writeFileSync(entry, source)
  const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url))
  const run = spawnSync(process.execPath, [cli, entry], { encoding: 'utf8' })
  assert.equal(run.status, 0, run.stderr)
  assert.deepEqual(preview(source), {
    ok: true,
    code: readFileSync(join(root, 'sample.ahk'), 'utf8').slice(1),
  })

  const failed = preview('\nconst message: string = 42')
  assert.equal(failed.ok, false)
  assert.equal(failed.diagnostics[0].code, 'TS2322')
  assert.equal(failed.diagnostics[0].file, 'preview.ts')
  assert.equal(failed.diagnostics[0].line, 2)
  assert.equal(failed.diagnostics[0].column, 7)

  const imported = preview('import ' + JSON.stringify(entry.replaceAll('\\', '/')))
  assert.equal(imported.ok, false)
  assert.equal(imported.diagnostics[0].code, 'TS2882')
  const reference = preview('/// <reference path=' + JSON.stringify(entry.replaceAll('\\', '/')) + ' />')
  assert.equal(reference.ok, false)
  assert.equal(reference.diagnostics[0].code, 'TS6053')
})

test('B1–B3, H2 the bundled worker matches the CLI and reports project-relative paths', (t) => {
  const example = previewExample()
  const root = mkdtempSync(join(tmpdir(), 'type-ahk-preview-project-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  for (const [name, source] of Object.entries(example.files)) writeFileSync(join(root, name), source)
  const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url))
  const file = join(root, example.entry)
  const run = spawnSync(process.execPath, [cli, file], { encoding: 'utf8' })
  assert.equal(run.status, 0, run.stderr)
  assert.deepEqual(compilePreview(example), { ok: true, code: readFileSync(file.replace(/\.ts$/, '.ahk'), 'utf8').slice(1) })

  example.files['catalog.ts'] = 'const invalid: string = 42\n'
  const failed = compilePreview(example)
  assert.equal(failed.ok, false)
  assert.ok(failed.diagnostics.some(({ file, code, line }) => file === 'catalog.ts' && code === 'TS2322' && line === 1))

  const nested = {
    entry: 'app/main.ts',
    files: {
      'app/main.ts': 'import { write } from "../lib/write.ts"\nwrite()\n',
      'lib/write.ts': 'import { NativeEcho } from "./native.ahk"\nexport function write() { NativeEcho("in memory") }\n',
      'lib/native.d.ahk.ts': 'export declare function NativeEcho(input: string): void\n',
      'lib/native.ahk': 'NativeEcho(input) {\n}\n',
    },
  }
  const nestedOutput = compilePreview(nested)
  assert.equal(nestedOutput.ok, true, JSON.stringify(nestedOutput))
  assert.match(nestedOutput.code, /#Include "%A_ScriptDir%\\\.\.\\lib\\native\.ahk"/)
  delete nested.files['lib/native.ahk']
  assert.ok(compilePreview(nested).diagnostics.some(({ code }) => code === 'AHK1005'))
})

test('D1, D2 folder loading and AHK export preserve the relative layout and BOM', async () => {
  const sources = {
    'root/src/main.ts': 'import { Notify } from "../lib/native.ahk"\nNotify("works")\n',
    'root/lib/native.d.ahk.ts': 'export declare function Notify(message: string): void',
    'root/lib/native.ahk': 'Notify(message) {\n    MsgBox("窗口 " . message)\n}\n',
    'root/node_modules/ignore.ts': 'throw new Error()',
    'root/dist/ignore.ahk': 'ExitApp()',
  }
  const project = await readFolder(Object.entries(sources).map(([name, source]) => ({
    webkitRelativePath: name, size: Buffer.byteLength(source), text: async () => source,
  })))
  assert.equal(project.entry, 'src/main.ts')
  assert.deepEqual(Object.keys(project.files), ['lib/native.ahk', 'lib/native.d.ahk.ts', 'src/main.ts'])
  const compiled = compilePreview(project)
  assert.equal(compiled.ok, true, JSON.stringify(compiled))
  const download = exportScript(project, compiled.code)
  assert.equal(download.filename, 'main-ahk.zip')
  const contents = unzipSync(download.bytes)
  assert.deepEqual(Object.keys(contents).sort(), ['lib/native.ahk', 'src/main.ahk'])
  assert.equal(Buffer.from(contents['src/main.ahk']).toString('utf8'), '\ufeff' + compiled.code)
  assert.equal(Buffer.from(contents['lib/native.ahk']).toString('utf8'), '\ufeff' + sources['root/lib/native.ahk'])

  const file = exportScript({ entry: 'preview.ts', files: {} }, 'sample')
  assert.equal(file.filename, 'preview.ahk')
  assert.equal(Buffer.from(file.bytes).toString('utf8'), '\ufeffsample')
  for (const name of ['MAIN.ahk', 'main.ahk/helper.ahk']) {
    assert.throws(() => exportScript({ entry: 'main.ts', files: { [name]: '' } }, 'sample'),
      /Windows export paths conflict/)
  }
})

test('J1, J2 the preview loads and recompiles project alias configuration', (t) => {
  const project = {
    entry: 'src/main.ts',
    files: {
      'tsconfig.json': '{ "extends": "./config/base.json" }',
      'config/base.json': '{ "compilerOptions": { "paths": { "@shared": ["../src/shared.ts"] } } }',
      'src/main.ts': 'import { message } from "@shared"\nimport { MsgBox } from "type-ahk/ahk"\nMsgBox(message)',
      'src/shared.ts': 'export const message = "aliased"',
    },
  }
  const root = mkdtempSync(join(tmpdir(), 'type-ahk-alias-preview-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  for (const [name, source] of Object.entries(project.files)) {
    const destination = join(root, name)
    mkdirSync(dirname(destination), { recursive: true })
    writeFileSync(destination, source)
  }
  const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url))
  const run = spawnSync(process.execPath, [cli, join(root, project.entry)], { encoding: 'utf8' })
  assert.equal(run.status, 0, run.stderr)
  const expected = readFileSync(join(root, 'src/main.ahk'), 'utf8').slice(1)
  assert.deepEqual(compilePreview(project), { ok: true, code: expected })

  const config = project.files['config/base.json']
  project.files['config/base.json'] = '{}'
  const failed = compilePreview(project)
  assert.equal(failed.ok, false)
  assert.equal(failed.diagnostics[0].code, 'TS2307')
  assert.equal(failed.diagnostics[0].file, 'src/main.ts')
  project.files['config/base.json'] = '{"compilerOptions":{"paths":{"@shared":null}}}'
  const malformed = compilePreview(project)
  assert.equal(malformed.ok, false)
  assert.equal(malformed.diagnostics[0].code, 'TS5063')
  assert.equal(malformed.diagnostics[0].file, 'tsconfig.json')
  project.files['config/base.json'] = config
  assert.deepEqual(compilePreview(project), { ok: true, code: expected })
})

test('E2, E3 the offline worker resolves native declarations and aliased project symbols', () => {
  const source = [
    'import { MsgBox } from "type-ahk/ahk"',
    'import { settings } from "@settings"',
    'import { NativeMessage } from "./message.ahk"',
    'MsgBox(settings.title)',
    'NativeMessage()',
    '',
  ].join('\n')
  const settings = 'export const settings = { title: "window", x: 12 }'
  const project = {
    entry: 'src/main.ts',
    files: {
      'src/main.ts': source.replaceAll('\n', '\r\n'),
      'src/settings.ts': settings,
      'src/message.d.ahk.ts': 'export declare function NativeMessage(): string',
      'tsconfig.json': '{"compilerOptions":{"paths":{"@settings":["./src/settings.ts"]}}}',
    },
  }
  const query = (kind, offset) => queryEditor(project, kind, project.entry, offset)
  const prefix = source.lastIndexOf('title')
  const completion = query('completion', prefix + 2)
  assert.equal(completion.from, prefix)
  assert.equal(completion.to, prefix + 'title'.length)
  assert.ok(completion.options.some(({ label }) => label === 'title'))
  assert.match(query('hover', prefix + 1).signature, /title: string/)
  assert.match(query('hover', source.lastIndexOf('MsgBox') + 1).signature, /MsgBox\(text: string, title\?: string\): void/)
  assert.deepEqual(query('definition', prefix + 1), {
    file: 'src/settings.ts',
    from: settings.indexOf('title'),
  })
  const imported = source.indexOf('MsgBox')
  assert.ok(query('completion', imported + 2).options.some(({ label }) => label === 'Hotkey'))
  assert.deepEqual(query('definition', source.lastIndexOf('NativeMessage') + 1), {
    file: 'src/message.d.ahk.ts',
    from: 'export declare function '.length,
  })

  project.files['src/settings.ts'] = 'export const settings = { theme: "dark" }'
  const updated = query('completion', prefix)
  assert.ok(updated.options.some(({ label }) => label === 'theme'))
  assert.ok(!updated.options.some(({ label }) => label === 'title'))
})

test('the offline compiler matches the CLI for newer syntax, including suspended loops', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'type-ahk-preview-syntax-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const fixtures = new URL('./fixtures/', import.meta.url)
  const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url))
  for (const folder of [
    'async-flow', 'disposal', 'object-methods', 'regex', 'unicode-regex', 'generator-loop', 'suspended-enumeration',
    'async-exception', 'generator-exception', 'suspended-iterator', 'suspended-expression', 'suspended-branches',
    'async-generator', 'async-disposal', 'top-level-await', 'module-namespace', 'dynamic-import', 'cyclic-modules',
    'loop-closures', 'loop-resources', 'optional-member-calls', 'iterator-protocols', 'iterable-patterns',
    'iterator-results', 'thenables', 'computed-import', 'runtime-classes', 'private-members', 'super-writes', 'member-updates',
    'keyed-collections', 'array-search', 'byte-arrays',
    'computed-class-keys', 'suspended-classes', 'abstract-equality', 'relational-comparison', 'number-special',
    'arithmetic-coercion',
    'suspended-destructuring', 'json-import-attributes', 'project-dynamic-imports', 'standard-decorators', 'object-prototypes',
    'property-descriptors', 'class-prototypes', 'built-in-prototypes', 'fixed-path-aliases', 'json-namespace-imports',
    'class-prototype-mutation', 'regexp-backreferences',
  ]) {
    const directory = new URL(folder + '/', fixtures)
    const files = Object.fromEntries(readdirSync(directory).filter((name) => /\.(ts|json)$/.test(name)).map((name) =>
      [name, readFileSync(new URL(name, directory), 'utf8')]))
    const entry = 'main.ts'
    const source = fileURLToPath(new URL(folder + '/' + entry, fixtures))
    const output = join(root, folder + '.ahk')
    const reference = spawnSync(process.execPath, [cli, source, '-o', output], { encoding: 'utf8' })
    const offline = compilePreview({ entry, files })
    assert.equal(offline.ok, true, JSON.stringify(offline))
    assert.equal(reference.status, 0, reference.stderr)
    assert.equal(offline.code, readFileSync(output, 'utf8').slice(1), folder)
  }
})

test('PI2 CLI and offline preview honor inherited module selection and aliases', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'type-ahk-preview-imports-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const files = {
    'tsconfig.json': '{"extends":"./config/base.json"}',
    'config/base.json': '{"include":["../src/*.ts","../data/*.json"],"exclude":["../src/ignored.ts"],"compilerOptions":{"paths":{"@modules/*":["../src/*"]}}}',
    'main.ts': 'export function load(path: string): Promise<{ default: unknown }> { return import(path) }',
    'src/valid.ts': 'export default "included"',
    'src/ignored.ts': 'export const value: number = "excluded"',
    'data/settings.json': '{"enabled":true}',
  }
  for (const [file, content] of Object.entries(files)) {
    const path = join(root, file)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, content)
  }
  const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url))
  const run = spawnSync(process.execPath, [cli, join(root, 'main.ts')], { encoding: 'utf8' })
  assert.equal(run.status, 0, run.stderr)
  const offline = compilePreview({ entry: 'main.ts', files })
  assert.equal(offline.ok, true, JSON.stringify(offline))
  assert.equal(offline.code, readFileSync(join(root, 'main.ahk'), 'utf8').slice(1))
  assert.match(offline.code, /"@modules\/valid\.js"/)
  assert.match(offline.code, /"\.\/data\/settings\.json"/)
  assert.doesNotMatch(offline.code, /ignored\.ts/)
})

test('JA3 resolves a JSON alias and locates invalid data and import attributes', () => {
  const files = {
    'tsconfig.json': '{"compilerOptions":{"paths":{"@presets":["./data/presets.json"]}}}',
    'main.ts': 'import presets from "@presets" with { type: "json" }; export const title = presets.title',
    'data/presets.json': '{"title":"Default workspace"}',
  }
  const project = { entry: 'main.ts', files }
  const compiled = compilePreview(project)
  assert.equal(compiled.ok, true, JSON.stringify(compiled))
  assert.match(compiled.code, /"Default workspace"/)

  files['main.ts'] = files['main.ts'].replace('"json"', '"other"')
  const badAttributes = compilePreview(project)
  assert.equal(badAttributes.ok, false)
  assert.equal(badAttributes.diagnostics[0].file, 'main.ts')
  assert.match(badAttributes.diagnostics[0].message, /JSON module/)

  files['main.ts'] = files['main.ts'].replace('"other"', '"json"')
  files['data/presets.json'] = '{"title":"invalid",}'
  const badData = compilePreview(project)
  assert.equal(badData.ok, false)
  assert.equal(badData.diagnostics[0].file, 'data/presets.json')
})

test('JN2 checks namespace fields and maps editor definitions to the JSON source', () => {
  const source = 'import * as presets from "./presets.json" with { type: "json" }; export const title: string = presets.default.title'
  const data = '{\n  "title": 99,\n  "title": "Default workspace"\n}'
  const project = { entry: 'main.ts', files: { 'main.ts': source, 'presets.json': data } }
  const result = compilePreview(project)
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.match(result.code, /"Default workspace"/)
  const property = source.lastIndexOf('title')
  assert.match(queryEditor(project, 'hover', project.entry, property + 1).signature, /"title": string/)
  assert.deepEqual(queryEditor(project, 'definition', project.entry, property + 1), {
    file: 'presets.json', from: data.lastIndexOf('"title"'),
  })

  project.files['main.ts'] = source.replace('presets.default.title', 'presets.title')
  const missing = compilePreview(project)
  assert.equal(missing.ok, false)
  assert.equal(missing.diagnostics[0].file, 'main.ts')
  assert.equal(missing.diagnostics[0].code, 'TS2339')

  project.files['presets.json'] = '{"title":"invalid",}'
  const invalid = compilePreview(project)
  assert.equal(invalid.ok, false)
  assert.equal(invalid.diagnostics[0].file, 'presets.json')
})
