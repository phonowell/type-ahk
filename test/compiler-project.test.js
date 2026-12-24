import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { compile } from '../dist/index.js'
import { workspace } from './workspace-fixture.js'
import { assertCode, fixtures } from './compiler-fixture.js'

const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url))

test('N5 diagnoses a construct in the module that contains it', (t) => {
  const root = workspace(t)
  writeFileSync(join(root, 'entry.ts'), 'import "./unsupported.js"\n')
  const entry = join(root, 'entry.ts')
  const dependency = join(root, 'unsupported.ts')
  writeFileSync(dependency, '// @ts-nocheck\nwith ({}) {}\n')
  const result = compile({ entry })
  assert.equal(result.ok, false)
  assert.deepEqual(result.diagnostics.map(({ code, file, line, column }) => ({ code, file, line, column })), [
    { code: 'AHK1001', file: dependency, line: 2, column: 1 },
  ])
})

test('N5 diagnoses TypeScript errors in dependencies', (t) => {
  const root = workspace(t)
  const entry = join(root, 'entry.ts')
  const dependency = join(root, 'dependency.ts')
  writeFileSync(entry, 'import "./dependency.js"\n')
  writeFileSync(dependency, 'const text: string = false\n')
  const result = compile({ entry })
  assert.equal(result.ok, false)
  assert.equal(result.diagnostics[0].code, 'TS2322')
})

test('N5 CLI handles errors and writes BOM only on successful compilation', (t) => {
  const root = workspace(t)
  const entry = join(root, 'entry.ts')
  const output = join(root, 'entry.ahk')
  writeFileSync(output, 'previous output')
  writeFileSync(entry, '// @ts-nocheck\nwith ({}) {}\n')
  const failed = spawnSync(process.execPath, [cli, entry], { encoding: 'utf8' })
  assert.equal(failed.status, 1)
  assert.match(failed.stderr, /entry\.ts:2:1.*AHK1001/)
  assert.equal(readFileSync(output, 'utf8'), 'previous output')
  assert.equal(spawnSync(process.execPath, [cli, entry, '-o']).status, 2)
  writeFileSync(entry, 'const x = 1\n')
  const success = spawnSync(process.execPath, [cli, entry], { encoding: 'utf8' })
  assert.equal(success.status, 0, success.stderr)
  assert.equal(readFileSync(output, 'utf8').charCodeAt(0), 0xfeff)
})

test('N6 output is deterministic across directories', (t) => {
  const root = workspace(t)
  cpSync(join(fixtures, 'modules'), root, { recursive: true })
  assert.equal(assertCode(join(fixtures, 'modules/main.ts')), assertCode(join(root, 'main.ts')))
})

test('L1, L2, L4 resolve native imports from their source and emit one output-relative include', (t) => {
  const source = join(fixtures, 'native')
  const path = workspace(t)
  cpSync(source, path, { recursive: true })
  const code = assertCode(join(source, 'main.ts'))
  assert.equal(code, assertCode(join(path, 'main.ts')))
  assert.deepEqual(code.match(/^#Include .*$/gm), ['#Include "%A_ScriptDir%\\窗口 library\\windows.ahk"'])
  assert.match(code, /DescribeWindow\("terminal"\)/)
  assert.match(code, /DescribeWindow\(ts_title\)/)

  const result = compile({ entry: join(path, 'main.ts'), output: join(path, 'out/script.ahk') })
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.deepEqual(result.code.match(/^#Include .*$/gm), ['#Include "%A_ScriptDir%\\..\\窗口 library\\windows.ahk"'])
})

test('L3 reports native library errors at the TypeScript source', (t) => {
  const root = workspace(t)
  const entry = join(root, 'entry.ts')
  const declaration = join(root, 'native.d.ahk.ts')
  const library = join(root, 'native.ahk')
  const imported = 'import { NativeEcho } from "./native.ahk"\n'
  writeFileSync(entry, imported + 'NativeEcho("ok")\n')

  function expectDiagnostic(options, code, line, column) {
    const result = compile({ entry, ...options })
    assert.equal(result.ok, false)
    assert.deepEqual(result.diagnostics.map(({ code, file, line, column }) => ({ code, file, line, column })), [
      { code, file: entry, line, column },
    ])
  }

  expectDiagnostic({}, 'TS2307', 1, 28)
  writeFileSync(declaration, 'export declare function NativeEcho(value: string): string\n')
  expectDiagnostic({}, 'AHK1005', 1, 28)
  const existing = join(root, 'entry.ahk')
  writeFileSync(existing, 'existing script')
  const failed = spawnSync(process.execPath, [cli, entry], { encoding: 'utf8' })
  assert.equal(failed.status, 1)
  assert.match(failed.stderr, /entry\.ts:1:28.*AHK1005/)
  assert.equal(readFileSync(existing, 'utf8'), 'existing script')

  writeFileSync(library, 'NativeEcho(value) => value\n')
  expectDiagnostic({ output: library }, 'AHK1005', 1, 28)
  writeFileSync(entry, imported + 'NativeEcho(1)\n')
  expectDiagnostic({}, 'TS2345', 2, 12)
  writeFileSync(entry, 'import "./native.ahk"\n')
  expectDiagnostic({}, 'AHK1001', 1, 8)
  writeFileSync(entry, imported + 'const echo = NativeEcho\n')
  expectDiagnostic({}, 'AHK1001', 2, 14)
  writeFileSync(declaration, 'export declare function NativeEcho(value: string): string\n' +
    'export declare function nativeEcho(value: string): string\n')
  writeFileSync(entry, 'import { NativeEcho, nativeEcho } from "./native.ahk"\n')
  const collision = compile({ entry })
  assert.equal(collision.ok, false)
  assert.match(collision.diagnostics[0].message, /nativeEcho conflicts with imported function NativeEcho/)
  assert.equal(collision.diagnostics[0].column, 22)
})

test('E2 packaging usage and missing tool failures preserve the destination', (t) => {
  const root = workspace(t)
  const entry = join(root, 'entry.ts')
  const output = join(root, 'entry.exe')
  writeFileSync(entry, 'const value = 1\n')
  writeFileSync(output, 'previous executable')
  const wrongExtension = spawnSync(process.execPath, [cli, entry, '--exe', '-o', join(root, 'entry.ahk')], {
    encoding: 'utf8',
  })
  assert.equal(wrongExtension.status, 2, wrongExtension.stderr)
  const unavailable = spawnSync(process.execPath, [cli, entry, '--exe', '-o', output], {
    encoding: 'utf8', env: { ...process.env, AHK2EXE: '', AHK_EXE: '' },
  })
  assert.equal(unavailable.status, 1, unavailable.stderr)
  assert.match(unavailable.stderr, process.platform === 'win32' ? /Set AHK2EXE/ : /requires Windows/)
  assert.equal(readFileSync(output, 'utf8'), 'previous executable')
})

test('A3 and AI4 compile array methods and the species getter', (t) => {
  const entry = join(workspace(t), 'entry.ts')
  writeFileSync(entry, 'const values = [1, 2]\nvalues.filter((value) => value)\n')
  assert.match(assertCode(entry), /ts_runtime_arrayFilter\(ts_array_receiver,/)

  writeFileSync(entry, 'const values = [1, 2]\nvalues.toSpliced(0, 1)\n')
  assert.match(assertCode(entry), /ts_runtime_arrayToSpliced\(ts_array_receiver, 0\.0, 1\.0\)/)

  writeFileSync(entry, 'const values = [1, 2]\nconst factory = Array[Symbol.species]\n')
  assert.match(assertCode(entry), /ts_runtime_dynamicRead\(ts_runtime_arrayIntrinsic\(\), ts_runtime_wellKnownSymbol\("species"\)\)/)
})

test('PS1 and OP1 lower inherited object methods and emit literal prototypes', (t) => {
  const entry = join(workspace(t), 'entry.ts')
  writeFileSync(entry, 'const record = { title: "note" }\nconst method = record.toString\n')
  assert.match(assertCode(entry), /ts_runtime_dynamicRead\(ts_record, "toString"\)/)

  writeFileSync(entry, 'const prototype = {}\nconst record = { __proto__: prototype }\n')
  assert.match(assertCode(entry), /ts_runtime_literalPrototype\(ts_record, ts_prototype\)/)

  writeFileSync(entry, 'const prototype = {}\nconst record: object = Object.create(prototype, {})\n')
  assert.match(assertCode(entry), /ts_runtime_dynamicInvoke\(ts_runtime_dynamicRead\(ts_member_receiver\w*, "create"\), ts_member_receiver\w*, ts_prototype,/)
})

test('M1, M3 line maps are portable and locate callback statements after moving output', (t) => {
  const original = workspace(t)
  const moved = workspace(t)
  const source = 'import { MsgBox } from "type-ahk/ahk"\n\nconst values = [1]\nvalues.forEach((n) => MsgBox("callback"))\n'
  const entry = join(original, 'preview.ts')
  const output = join(original, 'preview.ahk')
  writeFileSync(entry, source)
  const result = compile({ entry, output, sourceMap: true })
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.equal(result.code, assertCode(entry))
  const generatedLine = result.code.split('\n').findIndex((line) => line.includes('return MsgBox')) + 1
  assert.deepEqual(result.sourceMap.find((entry) => entry.generatedLine === generatedLine), {
    generatedLine, file: 'preview.ts', line: 4, column: 23,
  })
  assert.ok(!result.sourceMap.some((entry) => entry.generatedLine === 1))

  const build = spawnSync(process.execPath, [cli, entry, '--source-map', '-o', output], { encoding: 'utf8' })
  assert.equal(build.status, 0, build.stderr)
  cpSync(original, moved, { recursive: true })
  const movedOutput = join(moved, 'preview.ahk')
  const runLocate = (line) => spawnSync(process.execPath, [cli, '--locate', movedOutput, String(line)], { encoding: 'utf8' })
  const traced = runLocate(generatedLine)
  assert.equal(traced.status, 0, traced.stderr)
  assert.equal(traced.stdout.trim(), join(moved, 'preview.ts') + ':4:23')
  assert.equal(runLocate(1).status, 1)
  assert.equal(runLocate(0).status, 2)
  writeFileSync(movedOutput, result.code)
  assert.match(runLocate(generatedLine).stderr, /has no type-ahk source map/)
})

test('C1 project discovery loads inherited aliases and preserves dependency identity', (t) => {
  const root = workspace(t)
  mkdirSync(join(root, 'config'))
  mkdirSync(join(root, 'project'))
  const entry = join(root, 'project', 'entry.ts')
  writeFileSync(join(root, 'config', 'helper.ts'), 'export const word = "only once"\n')
  writeFileSync(join(root, 'config', 'base.json'), `{
    "compilerOptions": {
      "paths": { "@helpers/*": ["./*"], "@exact": ["./helper"] }
    }
  }`)
  writeFileSync(join(root, 'project', 'tsconfig.json'), '{ "extends": "../config/base.json" }')
  writeFileSync(entry, [
    'import { word } from "@helpers/helper"',
    'import { word as other } from "@exact"',
    'import { MsgBox } from "type-ahk/ahk"',
    'MsgBox(word + other)',
  ].join('\n'))

  const code = assertCode(entry)
  assert.equal(code.match(/only once/g)?.length, 1)
  assert.match(code, /MsgBox\(\(ts_word \. ts_word\)\)/)
})

test('C2, C3 explicit project overrides discovery while preserving compiler semantics', (t) => {
  const root = workspace(t)
  const config = join(root, 'chosen.config.json')
  const entry = join(root, 'entry.ts')
  const output = join(root, 'entry.ahk')
  writeFileSync(join(root, 'tsconfig.json'), '{ "compilerOptions": { "paths": { "@message": ["./missing"] } } }')
  writeFileSync(join(root, 'helper.ts'), 'export const message = "selected project"\n')
  writeFileSync(config, `{
    // Editor options can coexist with the type-ahk input contract.
    "compilerOptions": {
      "strict": false,
      "paths": { "@message": ["./helper"], "type-ahk/ahk": ["./missing"] }
    }
  }`)
  writeFileSync(entry, 'import { MsgBox } from "type-ahk/ahk"\nimport { message } from "@message"\nMsgBox(message)\n')

  const run = () => spawnSync(process.execPath, [cli, 'entry.ts', '-p', 'chosen.config.json'], {
    cwd: root, encoding: 'utf8',
  })
  const selected = run()
  assert.equal(selected.status, 0, selected.stderr)
  const oldOutput = readFileSync(output, 'utf8')
  assert.match(oldOutput, /selected project/)
  writeFileSync(entry, 'function implicit(value) { return value }\n')
  assert.match(run().stderr, /TS7006/)
  writeFileSync(config, '{ "compilerOptions": }')
  const invalid = run()
  assert.equal(invalid.status, 1)
  assert.match(invalid.stderr, /chosen\.config\.json:1:\d+ TS\d+/)
  assert.equal(readFileSync(output, 'utf8'), oldOutput)
  for (const [substitution, code] of [[null, 'TS5063'], [[42], 'TS5064']]) {
    writeFileSync(config, JSON.stringify({ compilerOptions: { paths: { '@message': substitution } } }))
    const malformed = compile({ entry, project: config })
    assert.equal(malformed.ok, false)
    assert.equal(malformed.diagnostics[0].code, code)
    assert.equal(malformed.diagnostics[0].file, config)
    assert.equal(malformed.diagnostics[0].line, 1)
  }
})

test('switch resource declarations require an explicit block', (t) => {
  const entry = join(workspace(t), 'entry.ts')
  for (const prefix of ['', 'await ']) {
    writeFileSync(entry, 'export async function run(): Promise<void> {\n' +
      '  switch (1) {\n' +
      '    case 1: ' + prefix + 'using resource = null; break\n' +
      '  }\n' +
      '}\n')
    const result = compile({ entry })
    assert.equal(result.ok, false)
    assert.equal(result.diagnostics[0].line, 3)
    assert.match(result.diagnostics[0].message, /contained within a block/)
  }
})

test('F2 template substitutions preserve function source text', (t) => {
  const entry = join(workspace(t), 'entry.ts')
  writeFileSync(entry, 'const callback = () => 0\nconst value = `object = ${callback}`\n')
  const code = assertCode(entry)
  assert.match(code, /ts_runtime_functionSource\(ts_callback(?:_\d+)?\.Bind\(\), "\(\) => 0", 0\.0, 0\.0, "callback"\)/)
  assert.match(code, /^ts_runtime_functionToString\(/m)
})

test('O3 simple callbacks emit compact float literals and omit function string conversion', (t) => {
  const entry = join(workspace(t), 'entry.ts')
  writeFileSync(entry, 'const callback = () => [42, 1.25, 2147483648]\n')
  const code = assertCode(entry)
  assert.match(code, /\[42\.0, Float\("1\.25"\), Float\("2147483648"\)\]/)
  assert.match(code, /^ts_runtime_functionSource\(/m)
  assert.doesNotMatch(code, /^ts_runtime_functionToString\(/m)
})

test('V3 native bindings diagnose writes and enforce direct typed calls', (t) => {
  const entry = join(workspace(t), 'entry.ts')
  writeFileSync(entry, 'import { A_ScriptDir } from "type-ahk/ahk"\nA_ScriptDir = "different"\n')
  assert.equal(compile({ entry }).diagnostics[0].code, 'TS2632')
  writeFileSync(entry, 'import { WinMove } from "type-ahk/ahk"\nWinMove("left", 0, 1, 1)\n')
  assert.equal(compile({ entry }).diagnostics[0].code, 'TS2345')
  writeFileSync(entry, 'import { WinMove } from "type-ahk/ahk"\nconst move = WinMove\n')
  assert.match(compile({ entry }).diagnostics[0].message, /direct calls/)
})

test('G1–G3 re-exports share a binding through cycles and diagnose native namespace values', (t) => {
  const code = assertCode(join(fixtures, 'composition/main.ts'))
  assert.equal(code.match(/initialized once/g)?.length, 1)
  assert.doesNotMatch(code, /type-only module/)
  assert.match(code, /FileAppend\(/)

  const root = workspace(t)
  const entry = join(root, 'entry.ts')
  const helper = join(root, 'helper.ts')
  writeFileSync(entry, 'export * from "./helper.js"\n')
  writeFileSync(helper, 'export * from "./entry.js"\n')
  assert.match(assertCode(entry), /ts_runtime_evaluateModules\(/)

  writeFileSync(entry, 'import * as space from "type-ahk/ahk"\nconst unmodeled = space\n')
  const value = compile({ entry })
  assert.equal(value.ok, false)
  assert.match(value.diagnostics[0].code, /^AHK100[13]$/)
  assert.equal(value.diagnostics[0].line, 2)
  assert.equal(value.diagnostics[0].column, 19)
})

test('O1, O2 nested collections wrap and retain their source locations', (t) => {
  const entry = join(workspace(t), 'entry.ts')
  const description = 'A longer title '.repeat(6)
  writeFileSync(entry, `const catalog = [{ title: ${JSON.stringify(description)}, regions: [{ x: 0, width: 1 }] }]\n`)
  const result = compile({ entry, sourceMap: true })
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.match(result.code, /^global ts_catalog := \[\n    Map\(\n        "title", /m)
  const lines = result.code.split('\n')
  const field = lines.findIndex((line) => line.includes('"regions"')) + 1
  assert.deepEqual(result.sourceMap.find((mapping) => mapping.generatedLine === field), {
    generatedLine: field, file: 'entry.ts', line: 1, column: 1,
  })
})

test('K2 handwritten functions type-check inline callback results', (t) => {
  const root = workspace(t)
  cpSync(join(fixtures, 'function-values'), root, { recursive: true })
  const entry = join(root, 'main.ts')
  assert.match(assertCode(entry), /ApplySteps\(ts_runtime_functionSource\(ts_callback/)
  writeFileSync(entry, 'import { ApplySteps } from "./bridge.ahk"\nApplySteps((step) => "bad return")\n')
  const bad = compile({ entry })
  assert.equal(bad.ok, false)
  assert.equal(bad.diagnostics[0].code, 'TS2322')
  assert.equal(bad.diagnostics[0].line, 2)
})
