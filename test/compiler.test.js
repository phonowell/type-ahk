import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { compile } from '../dist/index.js'
import { workspace } from './workspace-fixture.js'

const fixtures = fileURLToPath(new URL('./fixtures/', import.meta.url))
const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url))

function assertCode(entry) {
  const result = compile({ entry })
  assert.equal(result.ok, true, JSON.stringify(result))
  return result.code
}

test('N1 emits shared dependencies once before their importers', () => {
  const code = assertCode(join(fixtures, 'modules/main.ts'))
  assert.match(code, /^#Requires AutoHotkey v2\.0[\r\n]/)
  assert.equal(code.match(/shared initialized/g)?.length, 1)
  assert.ok(code.indexOf('shared initialized') < code.indexOf('"left"'))
  assert.match(code, /ts_format\("left"\)|ts_left\("left"\)/)
})

test('PK2 locates package imports without a supported runtime implementation', (t) => {
  const root = workspace(t)
  const pkg = join(root, 'node_modules', 'declarations')
  mkdirSync(pkg, { recursive: true })
  writeFileSync(join(pkg, 'package.json'), JSON.stringify({
    name: 'declarations', exports: { '.': './index.d.ts', './js': { types: './index.d.ts', default: './index.js' } },
  }))
  writeFileSync(join(pkg, 'index.d.ts'), 'export declare const value: string')
  writeFileSync(join(pkg, 'index.js'), 'export const value = "js"')
  const entry = join(root, 'entry.ts')
  for (const [specifier, code] of [
    ['declarations', 'AHK1001'], ['declarations/js', 'AHK1001'], ['declarations/private', 'TS2307'],
    ['missing-source-package', 'TS2307'],
  ]) {
    writeFileSync(entry, `\nimport { value } from '${specifier}'\nvalue\n`)
    const result = compile({ entry })
    assert.equal(result.ok, false)
    assert.equal(result.diagnostics[0].code, code)
    assert.equal(result.diagnostics[0].line, 2)
  }
  writeFileSync(entry, "import type * as Types from 'declarations'\nconst value: typeof Types.value = 'types only'")
  assert.ok(assertCode(entry).includes('types only'))
})

test('N2–N4 compile closure, expression and callback fixtures', () => {
  for (const name of ['closures', 'expressions', 'callbacks', 'callback-lifetime']) {
    assert.ok(assertCode(join(fixtures, name + '.ts')).length > 100)
  }
})

test('T1, T2 compile loop clauses, conditional values and arithmetic updates', () => {
  const code = assertCode(join(fixtures, 'control-flow/main.ts'))
  assert.match(code, /while true/)
  assert.match(code, /\? "a" :/)
  assert.match(code, /Mod\(/)
})

test('H3, H4 compile fallthrough, labels and exception unwinding', () => {
  const code = assertCode(join(fixtures, 'branches/main.ts'))
  assert.match(code, /Loop 1/)
  assert.match(code, /continue 2/)
  assert.match(code, /break 2/)
  assert.match(code, /catch Any as/)
  assert.match(code, /finally/)
})

test('U1, U2 compile nullish values and guarded chains', () => {
  const code = assertCode(join(fixtures, 'nullish/main.ts'))
  assert.match(code, /ts_runtime_isNullish/)
  assert.match(code, /ts_runtime_optionalField/)
})

test('P4, P5 compile default and rest parameters and ordered spread', () => {
  const code = assertCode(join(fixtures, 'parameters/main.ts'))
  assert.match(code, /ts_first := unset/)
  assert.match(code, /ts_remaining\*/)
  assert.match(code, /ts_runtime_arrayConcat/)
})

test('D3, D4 compile destructured declarations, assignments and parameters', () => {
  const code = assertCode(join(fixtures, 'patterns/main.ts'))
  assert.match(code, /ts_pattern_iterator := ts_runtime_PatternIterator\(ts_row\)/)
  assert.match(code, /ts_runtime_unpackIterable\(ts_pattern/)
  assert.match(code, /ts_runtime_objectRest\(ts_pattern, "title", "item"\)/)
  assert.doesNotMatch(code, /^ts_runtime_arrayAtIndex\(/m)
})

test('DP1–DP3 compile iterable patterns with lazy reads and iterator closure', () => {
  const code = assertCode(join(fixtures, 'iterable-patterns/main.ts'))
  assert.match(code, /ts_runtime_PatternIterator\(/)
  assert.match(code, /ts_runtime_unpackIterable\(/)
  assert.match(code, /\.Skip\(\)/)
})

test('IR1, IR2 compile class iterator results and accessors', () => {
  const code = assertCode(join(fixtures, 'iterator-results/main.ts'))
  assert.match(code, /ts_runtime_iteratorDoneMember/)
  assert.match(code, /ts_runtime_iteratorValueMember/)
})

test('TH1–TH3 compile record and class thenable resolution', () => {
  const code = assertCode(join(fixtures, 'thenables/main.ts'))
  assert.match(code, /ts_runtime_promiseThenMember/)
  assert.match(code, /callback := ts_runtime_dynamicRead\(value, "then"\)/)
})

test('S1, S2 compile classes, fields, accessors and base calls', () => {
  const code = assertCode(join(fixtures, 'classes/main.ts'))
  assert.match(code, /ts_runtime_createClass\(ts_Base,/)
  assert.match(code, /ts_runtime_invokeSuper\(ts_Derived\.Prototype/)
  assert.match(code, /ts_runtime_instanceOf\([^\r\n]*, ts_Derived\)/)
})

test('RC1–RC3 compile runtime classes, inheritance and lexical captures', () => {
  const code = assertCode(join(fixtures, 'runtime-classes/main.ts'))
  assert.match(code, /ts_runtime_createClass\(/)
  assert.match(code, /ts_runtime_superMethod\(/)
})

test('DC7 compiles replacement objects and new.target in function superclasses', (t) => {
  const entry = join(workspace(t), 'entry.ts')
  writeFileSync(entry, 'class Child extends (function () { return { target: new.target } } as any) {}\nnew Child()')
  const code = assertCode(entry)
  assert.match(code, /ts_runtime_captureFunctionNewTarget\(\)/)
  assert.match(code, /ts_runtime_invokeSuper\(ts_Child\.Prototype/)
})

test('PM1, PM2 compile private element checks, initialization and writes', () => {
  const code = assertCode(join(fixtures, 'private-members/main.ts'))
  assert.match(code, /ts_runtime_privateHas\(/)
  assert.match(code, /ts_runtime_privateWrite\(/)
})

test('SW1, SW2 compile writes through super with the current receiver', () => {
  const code = assertCode(join(fixtures, 'super-writes/main.ts'))
  assert.match(code, /ts_runtime_superWrite\(/)
})

test('CK1, CK2 compile and reuse computed class member keys', () => {
  const code = assertCode(join(fixtures, 'computed-class-keys/main.ts'))
  assert.match(code, /ts_runtime_classKey\(/)
  assert.match(code, /ts_runtime_classCallTarget\(/)
})

test('SC1–SC3 compile suspended heritage and computed class keys', () => {
  const code = assertCode(join(fixtures, 'suspended-classes/main.ts'))
  assert.match(code, /ts_runtime_awaitValue\(/)
  assert.match(code, /local ts_operand\w* := ts_runtime_createClass/)
  assert.match(code, /\.Yield\(/)
})

test('V4, V5 compile defaults, enums, namespaces and generic signatures', () => {
  const code = assertCode(join(fixtures, 'declarations/main.ts'))
  assert.match(code, /ts_Mode := (?:Map|ts_runtime_RecordMap)\(/)
  assert.match(code, /ts_default_export/)
  assert.match(code, /ts_identity\(/)
  assert.match(code, /FileAppend\([^\r\n]*ts_default_export_2[^\r\n]*ts_default_export_2[^\r\n]*ts_message/)
})

test('V7 erases ambient declarations and checks unbound names when evaluated', (t) => {
  const entry = join(workspace(t), 'ambient.ts')
  writeFileSync(entry, 'declare var external: string\nconst text = "local"\n')
  assert.doesNotMatch(assertCode(entry), /ts_external/)
  writeFileSync(entry, 'declare var external: string\nconst text = external\n')
  assert.match(assertCode(entry), /ts_runtime_unboundName\("external"\)/)
})

test('Y1, Y2 compile truthiness, logical assignments, conversions and bitwise updates', () => {
  const code = assertCode(join(fixtures, 'value-operators/main.ts'))
  assert.match(code, /ts_runtime_truthy/)
  assert.match(code, /ts_runtime_bitwise/)
  assert.match(code, /ts_runtime_toString/)
})

test('R3, R4 compile computed records, spread, membership, deletion and iteration', () => {
  const code = assertCode(join(fixtures, 'record-operations/main.ts'))
  assert.match(code, /class ts_runtime_RecordData extends Map/)
  assert.match(code, /class ts_runtime_RecordMap extends ts_runtime_RecordData/)
  assert.match(code, /ts_runtime_dynamicEnumeration\(ts_enumeration_source/)
  assert.match(code, /ts_runtime_recordSpread/)
})

test('Q1, Q2 compile async continuations and promise handling', () => {
  const code = assertCode(join(fixtures, 'async-flow/main.ts'))
  assert.match(code, /ts_runtime_asyncRun/)
  assert.match(code, /ts_runtime_awaitValue/)
  assert.match(code, /class ts_runtime_Promise/)
})

test('Z1, Z2 compile generator suspension, sent values and iteration', () => {
  const code = assertCode(join(fixtures, 'generators/main.ts'))
  assert.match(code, /class ts_runtime_Generator/)
  assert.match(code, /ts_runtime_yieldFrom/)
})

test('Q5, Q6 compile loop suspension and continuation jumps', () => {
  const code = assertCode(join(fixtures, 'async-loop/main.ts'))
  assert.match(code, /return ts_runtime_awaitValue\(/)
  assert.match(code, /return ts_runtime_Continuation\(ts_suspended_loop_next/)
  assert.match(code, /return ts_runtime_Continuation\(ts_suspended_loop_after/)
})

test('Z3, Z4 compile generator loops through the shared continuation runner', () => {
  const code = assertCode(join(fixtures, 'generator-loop/main.ts'))
  assert.match(code, /return ts_runtime_Continuation\(ts_suspended_loop_next/)
  assert.match(code, /return ts_runtime_Continuation\(ts_suspended_loop_after/)
  assert.match(code, /return ts_runtime_yieldFrom\(/)
})

test('Q7, Z5 compile suspended collection loops with live value and key checks', () => {
  const code = assertCode(join(fixtures, 'suspended-enumeration/main.ts'))
  assert.match(code, /ts_enumeration_items.*\.Length/)
  assert.match(code, /ts_runtime_enumerationHas\(ts_enumeration_item/)
  assert.match(code, /ts_runtime_stringItems\(ts_enumeration_source/)
})

test('Q8, Q9 compile protected await continuations and pending completions', () => {
  const code = assertCode(join(fixtures, 'async-exception/main.ts'))
  assert.match(code, /catch Any as ts_exception/)
  assert.match(code, /ts_runtime_Continuation\(ts_finally.*\.Bind\(/)
  assert.match(code, /ts_runtime_Continuation\(ts_catch.*\.Bind\(/)
})

test('Z6, Z7 compile generator completion and delegated abrupt operations', () => {
  const code = assertCode(join(fixtures, 'generator-exception/main.ts'))
  assert.match(code, /ts_runtime_Continuation\(ts_finally.*\.Bind\(/)
  assert.match(code, /source\.Close\(sent\)/)
  assert.match(code, /source\.Raise\(sent\)/)
})

test('Q10, Z8 compile suspended iterator consumption and closure', () => {
  const code = assertCode(join(fixtures, 'suspended-iterator/main.ts'))
  assert.match(code, /ts_runtime_Continuation\(ts_iterator_close.*\.Bind\(/)
  assert.match(code, /ts_iterator.*\.Close\(\)/)
  assert.match(code, /ts_iterator.*\.Next\(\)/)
})

test('Q11, Z9 compile pending operands and short-circuit continuations', () => {
  const code = assertCode(join(fixtures, 'suspended-expression/main.ts'))
  assert.match(code, /local ts_operand/)
  assert.match(code, /ts_runtime_Continuation\(ts_expression_join.*\.Bind\(/)
  assert.match(code, /local ts_operand_\d+ := ts_runtime_dynamicInvoke\b/)
})

test('Q12, Z10 compile suspended selection, fallthrough and labeled exits', () => {
  const code = assertCode(join(fixtures, 'suspended-branches/main.ts'))
  assert.match(code, /return ts_runtime_Continuation\(ts_case_test/)
  assert.match(code, /return ts_runtime_Continuation\(ts_case_body/)
  assert.match(code, /ts_runtime_Continuation\(ts_after_label\)/)
})

test('AG1, AG2 compile async generators, yield delegation and async iteration', () => {
  const code = assertCode(join(fixtures, 'async-generator/main.ts'))
  assert.match(code, /class ts_runtime_AsyncGenerator/)
  assert.match(code, /return ts_runtime_asyncYieldFrom\(/)
  assert.match(code, /return ts_runtime_awaitValue\(ts_iterator.*\.Close\(\)/)
})

test('AD1, AD2 compile resource registration and disposal continuations', () => {
  const code = assertCode(join(fixtures, 'async-disposal/main.ts'))
  assert.match(code, /ts_runtime_registerResource\(ts_resources/)
  assert.match(code, /ts_runtime_disposeAsyncStack\(ts_resources/)
  assert.match(code, /ts_async_dispose\(\*\)/)
})

test('TLA1, TLA2 compile a single initializer per module with tracked dependencies', () => {
  const code = assertCode(join(fixtures, 'top-level-await/main.ts'))
  assert.match(code, /ts_runtime_evaluateModules\(\[/)
  assert.match(code, /ts_runtime_Module\("left\.ts", ts_module_initialize.*true/)
  assert.equal(code.match(/ts_runtime_Module\("state\.ts"/g)?.length, 1)
  assert.match(assertCode(join(fixtures, 'top-level-await/failure.ts')), /"reject\.ts"/)
})

test('NS1–NS3 compile namespace reflection over live bindings', () => {
  const code = assertCode(join(fixtures, 'module-namespace/main.ts'))
  assert.match(code, /class ts_runtime_ModuleNamespace extends ts_runtime_RecordMap/)
  assert.equal(code.match(/"alpha", ts_module_export/g)?.length, 1)
  assert.doesNotMatch(code, /"Invisible", ts_module_export/)
  assert.match(code, /this\.Extensible := false\s+this\.Getters := Map\(\)/)
})

test('DI1, DI2 bundle literal dynamic modules once', (t) => {
  const code = assertCode(join(fixtures, 'dynamic-import/main.ts'))
  assert.match(code, /ts_runtime_importModule\(\d+\.0, ts_module_namespace/)
  assert.equal(code.match(/ts_runtime_Module\("plugin\.ts"/g)?.length, 1)
  assert.match(code, /ts_runtime_Module\("unused\.ts"/)
  const root = workspace(t)
  const entry = join(root, 'main.ts')
  writeFileSync(join(root, 'helper.ts'), 'export const value = 1\n')
  writeFileSync(join(root, 'tsconfig.json'), '{"compilerOptions":{"paths":{"@helper":["./helper.ts"]}}}')
  writeFileSync(entry, 'export const answer = import("@helper")\n')
  assert.match(assertCode(entry), /ts_runtime_Module\("helper\.ts"/)
})

test('CI1–CI3 bundle finite computed imports and check all resolved targets', (t) => {
  const code = assertCode(join(fixtures, 'computed-import/main.ts'))
  assert.match(code, /ts_runtime_importSpecifier\(ts_choose/)
  assert.equal(code.match(/ts_runtime_Module\("plugin\.ts"/g)?.length, 1)
  assert.match(code, /ts_runtime_Module\("nested\.ts"/)
  const root = workspace(t)
  const entry = join(root, 'main.ts')
  const target = join(root, 'helper.ts')
  writeFileSync(target, 'export const value = 1\n')
  writeFileSync(join(root, 'tsconfig.json'), '{"compilerOptions":{"paths":{"@helper":["./helper.ts"]}}}')
  writeFileSync(entry, 'const target = "@helper"\nvoid import(target)\n')
  assert.match(assertCode(entry), /ts_runtime_Module\("helper\.ts"/)
  writeFileSync(target, 'export const value: number = "wrong"\n')
  const invalid = compile({ entry })
  assert.equal(invalid.ok, false)
  assert.equal(invalid.diagnostics[0].file, target)
  assert.equal(invalid.diagnostics[0].code, 'TS2322')
})

test('PI1 and PI3 bundle imports from a project or the entry directory', (t) => {
  const project = assertCode(join(fixtures, 'project-dynamic-imports/main.ts'))
  assert.match(project, /specifier := ts_runtime_normalizeImportSpecifier\(ts_runtime_stringCoerce\(specifier\)\)/)
  assert.match(project, /"@modules\/beta\.js"/)
  assert.doesNotMatch(project, /excluded\.ts/)
  const root = workspace(t)
  const entry = join(root, 'main.ts')
  writeFileSync(join(root, 'helper.ts'), 'export const value = 1\n')
  writeFileSync(entry, 'const target: string = "./helper.ts"\nvoid import(target)\n')
  assert.match(assertCode(entry), /ts_runtime_Module\("helper\.ts"/)
})

test('CY1–CY3 compile cyclic module components and deferred evaluation', () => {
  const code = assertCode(join(fixtures, 'cyclic-modules/main.ts'))
  assert.match(code, /ts_runtime_ModuleComponent/)
  assert.match(code, /ts_runtime_Module\("async-left\.ts", ts_module_initialize.*true/)
  assert.match(code, /global ts_hoisted := ts_runtime_undefined\(\)/)
  assert.match(assertCode(join(fixtures, 'cyclic-modules/failure.ts')), /"failed-b\.ts"/)
})

test('X1, X2 compile tagged templates and var hoisting', () => {
  const code = assertCode(join(fixtures, 'bindings-and-tags/main.ts'))
  assert.match(code, /ts_runtime_template/)
  assert.match(code, /local ts_counter := ts_runtime_undefined/)
})

test('W1, W2 compile using blocks and Symbol.dispose methods', () => {
  const code = assertCode(join(fixtures, 'disposal/main.ts'))
  assert.match(code, /ts_dispose\(/)
  assert.match(code, /ts_runtime_dispose/)
})

test('M4, M5 compile object literal methods and accessor descriptors', () => {
  const code = assertCode(join(fixtures, 'object-methods/main.ts'))
  assert.match(code, /ts_runtime_RecordMethod/)
  assert.match(code, /SetAccessor\(/)
  assert.match(code, /ts_runtime_dynamicInvoke\(ts_runtime_dynamicRead\(ts_member_receiver/)
})

test('A4, A5 compile sparse array holes, membership and traversal', () => {
  const code = assertCode(join(fixtures, 'sparse-arrays/main.ts'))
  assert.match(code, /ts_runtime_arrayWithHoles/)
  assert.match(code, /ts_runtime_arrayDelete/)
  assert.match(code, /ts_loop_array := ts_source/)
  assert.match(code, /for ts_loop_slot, ts_loop_value in ts_loop_array/)
  assert.match(code, /ts_runtime_arrayLikeGet\(ts_loop_array, ts_loop_slot - 1\)/)
})

test('PF19 keeps the native loop for arrays in scripts without property helpers', (t) => {
  const entry = join(workspace(t), 'entry.ts')
  writeFileSync(entry, 'for (const item of [1, 2]) {}\n')
  const code = assertCode(entry)
  assert.match(code, /for ts_loop_value in \[1\.0, 2\.0\]/)
  assert.match(code, /ts_loop_value \?\? ts_runtime_undefined\(\)/)
  assert.doesNotMatch(code, /ts_runtime_arrayLikeGet/)
})

test('RE1, RE2 compile regular expression literals, captures and state', () => {
  const code = assertCode(join(fixtures, 'regex/main.ts'))
  assert.match(code, /class ts_runtime_RegExp/)
  assert.match(code, /\.LastIndex :=/)
})

test('UR1–UR5 compile Unicode patterns, character sets and capture indices', () => {
  const code = assertCode(join(fixtures, 'unicode-regex/main.ts'))
  assert.match(code, /ts_runtime_RegExp\(/)
  assert.match(code, /properties\.StoreDescriptor\("indices"/)
  assert.match(code, /ts_runtime_RegExp_FindCharacterSet\(self,/)
  assert.match(code, /\\x\{1F600\}/)
})

test('UR9 pins Unicode property data to the Test262 Unicode version', () => {
  const regexpRequire = createRequire(createRequire(import.meta.url).resolve('regexpu-core'))
  assert.equal(regexpRequire('regenerate-unicode-properties/unicode-version.js'), '17.0.0')
})

test('FC1–FC3 and LE1–LE5 compile literal Function construction and eval', () => {
  const code = assertCode(join(fixtures, 'function-prototype-invocation/main.ts'))
  assert.match(code, /ts_runtime_literalFunction\(ts_runtime_functionSource/)
  assert.match(code, /ts_runtime_functionSyntax\("Unexpected token/)
  assert.match(code, /ts_runtime_arithmetic\("\+", ts_\w+, ts_step(?:_\d+)?\)/)
  assert.match(code, /ts_runtime_specialFunction\(.+"AsyncGenerator"\)/)
})

test('EQ1, EQ2 compile abstract equality and primitive conversion', () => {
  const code = assertCode(join(fixtures, 'abstract-equality/main.ts'))
  assert.match(code, /ts_runtime_looseEqual\(/)
  assert.match(code, /ts_runtime_wellKnownSymbol\("toPrimitive"\)/)
})

test('RC4, RC5 compile relational comparison and exact mixed numeric order', () => {
  const code = assertCode(join(fixtures, 'relational-comparison/main.ts'))
  assert.match(code, /ts_runtime_relational\(/)
  assert.match(code, /ts_runtime_bigNumberOrder\(/)
})

test('NS1–NS4 compile special Number values, comparisons and prototype formatting', () => {
  const code = assertCode(join(fixtures, 'number-special/main.ts'))
  assert.match(code, /ts_runtime_numberDivide\(/)
  assert.match(code, /ts_runtime_numberPower\(/)
  assert.match(code, /ts_runtime_sameValue\(/)
  assert.match(code, /ts_runtime_IntrinsicFunction\(method, 1\.0, ts_runtime_numberFormat\.Bind\(method\)/)
})

test('AC1, AC2 compile dynamic arithmetic and unary conversion', () => {
  const code = assertCode(join(fixtures, 'arithmetic-coercion/main.ts'))
  assert.match(code, /ts_runtime_arithmetic\(/)
  assert.match(code, /ts_runtime_numericUnary\(/)
})

test('SD1–SD3 emit resumable pattern reads and iterator cleanup', () => {
  const code = assertCode(join(fixtures, 'suspended-destructuring/main.ts'))
  assert.match(code, /pattern_iterator\w* := ts_runtime_PatternIterator\(/)
  assert.match(code, /pattern_close_on_throw\w*\(ts_\w+, \*\)/)
})

test('BI1–BI3 compile exact BigInt literals, arithmetic and signed bitwise operations', () => {
  const code = assertCode(join(fixtures, 'bigint/main.ts'))
  assert.match(code, /class ts_runtime_BigInt/)
  assert.match(code, /"20000000000000000000"/)
  assert.match(code, /ts_runtime_bigints\("<<",/)
  assert.match(code, /ts_runtime_bigints\("\^",/)
})

test('IT1 compiles string traversal and array key iteration', () => {
  const code = assertCode(join(fixtures, 'iteration/main.ts'))
  assert.match(code, /ts_runtime_stringItems/)
  assert.match(code, /ts_runtime_dynamicEnumeration\(ts_enumeration_source/)
})

test('IP1–IP3 compile iterator factories, delegation and spread', () => {
  const code = assertCode(join(fixtures, 'iterator-protocols/main.ts'))
  assert.match(code, /ts_runtime_symbol_iterator\(/)
  assert.match(code, /ts_runtime_wellKnownSymbol\("asyncIterator"\)/)
  assert.match(code, /ts_runtime_asyncYieldFrom\(/)
  assert.match(code, /ts_runtime_iterableToArray\(ts_guarded\)/)
})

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

test('CL1, CL2 compile loop closures through fresh iteration scopes', () => {
  const code = assertCode(join(fixtures, 'loop-closures/main.ts'))
  assert.match(code, /ts_iteration\(ts_first_iteration(?:_\d+)?, ts_i/)
  assert.match(code, /ts_runtime_Continuation\(ts_iteration\.Bind\(false, ts_i/)
})

test('LR1, LR2 compile loop headers through resource and iterator cleanup scopes', () => {
  const code = assertCode(join(fixtures, 'loop-resources/main.ts'))
  assert.match(code, /ts_runtime_registerResource\(ts_resources/)
  assert.match(code, /ts_runtime_disposeAsyncStack\(ts_resources/)
  assert.match(code, /ts_runtime_Continuation\(ts_dispose_resources.*ts_iterator_close/)
})

test('OC1, OC2 compile guarded member calls and receiver bindings', () => {
  const code = assertCode(join(fixtures, 'optional-member-calls/main.ts'))
  assert.match(code, /ts_runtime_bindRecordCall\([^\n]+, true\)/)
  assert.match(code, /ObjBindMethod\([^\n]+ts_member_show/)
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

test('PF1 and PF2 put the step at the end of a loop without continue', (t) => {
  const entry = join(workspace(t), 'numeric-loop.ts')
  writeFileSync(entry, 'let total = 0\nconst limit = 10\nfor (let index = 0; index < limit; index++) total += index\n')
  const code = assertCode(entry)
  assert.doesNotMatch(code, /first_iteration/)
  assert.match(code, /while \(ts_index < ts_limit\)/)
  assert.match(code, /ts_total \+= ts_index/)
  assert.match(code, /ts_index \+= 1\.0/)
  assert.doesNotMatch(code, /ts_runtime_stepNumeric/)
  assert.doesNotMatch(code, /ts_total := \(ts_total \+ 45\.0\)/)
  writeFileSync(entry, 'let total = 0\nfor (const value of [2, 3]) total += value * (total + 3)\n')
  const traversal = assertCode(entry)
  assert.match(traversal, /ts_total \+= \(ts_value \* \(ts_total \+ 3\.0\)\)/)
  assert.doesNotMatch(traversal, /ts_runtime_arithmetic|ts_left_operand/)
  writeFileSync(entry, 'let total = 2\nconst result = total * ((total = 4) + 3)\n')
  assert.match(assertCode(entry), /ts_left_operand := ts_total/)
})


test('PF24 proves native numeric updates in try blocks and retains checks across exceptional entry', (t) => {
  const entry = join(workspace(t), 'native-float.ts')
  writeFileSync(entry, `import { Buffer, NumGet } from 'type-ahk/ahk'
const bytes = new Buffer(4)
let total = 0
try {
  for (let index = 0; index < bytes.Size; index++) total += NumGet(bytes, index, 'UChar')
} finally {
  total += 1
}
`)
  const code = assertCode(entry)
  assert.match(code, /ts_total \+= Float\(NumGet\(ts_bytes, Integer\(ts_index\), "UChar"\)\)/)
  assert.match(code, /ts_index \+= 1\.0/)
  assert.match(code, /finally \{\s+ts_total := \(\(ts_total is Float\)/)
})

test('PF27 keeps the early read for captured bindings and writes inside native operands', (t) => {
  const entry = join(workspace(t), 'native-operands.ts')
  writeFileSync(entry, `import { Buffer, NumGet } from 'type-ahk/ahk'
const bytes = new Buffer(8)
for (let index = 0; index < bytes.Size; index++) {
  const beforeWrite = index + NumGet(bytes, (index = 0), 'UChar')
}
function captured() {
  let counter = 2
  const change = () => { counter = 0; return 0 }
  return counter + NumGet(bytes, change(), 'UChar')
}
`)
  const code = assertCode(entry)
  assert.match(code, /while \(ts_index < Float\(ts_bytes.Size\)\)/)
  assert.match(code, /ts_left_operand\w* := ts_index/)
  assert.match(code, /ts_left_operand\w* := ts_counter/)
})

test('PF28 counts only fixed loops whose bodies leave the lexical counter alone', (t) => {
  const entry = join(workspace(t), 'counted.ts')
  writeFileSync(entry, `let total = 0
for (let i = 0; i < 32; ++i) total += i
for (let j = 0; j < 16; j++) {
  total += j
  j++
}
const captured: (() => number)[] = []
for (let k = 0; k < 8; k++) captured.push(() => k)
`)
  const code = assertCode(entry)
  assert.match(code, /Loop 32 \{\s+(?:local|global) ts_i := \(A_Index - 1\.0\)/)
  assert.doesNotMatch(code, /Loop (?:16|8) \{/)

  writeFileSync(entry, `import { A_TickCount } from 'type-ahk/ahk'
for (let i = 0; A_TickCount < 100; i++) {
  const untouched = i
}
`)
  assert.match(assertCode(entry), /while \(Float\(A_TickCount\) < 100\.0\)/)
})

test('PF31 emits native division only for a known nonzero divisor', (t) => {
  const entry = join(workspace(t), 'division.ts')
  writeFileSync(entry, 'function quotient(value: number) { return value / 2 }\n')
  const direct = assertCode(entry)
  assert.match(direct, /return \(ts_value \/ 2\.0\)/)
  assert.doesNotMatch(direct, /ts_runtime_numberDivide/)
  writeFileSync(entry, 'function quotient(value: number) { return value / -0 }\n')
  assert.match(assertCode(entry), /ts_runtime_numberDivide\(ts_(?:value|left_operand)(?:_\d+)?,/)
})

test('NN2 emits native code only for closed numeric functions with loops', (t) => {
  const entry = join(workspace(t), 'native-numbers.ts')
  writeFileSync(entry, 'let offset = 1\nfunction sum(n: number): number {\n' +
    'let x = 0\nfor (let i = 0; i < n; i++) x += i\nreturn x\n}\n' +
    'function capture(n: number): number {\nfor (let i = 0; i < n; i++) offset++\nreturn offset\n}\n')
  const result = compile({ entry })
  assert.equal(result.ok, true, JSON.stringify(result))
  const code = result.code
  assert.equal((code.match(/:= ts_runtime_nativeNumberEntry\("/g) ?? []).length, 1)
  assert.match(code, /if \(ts_native_entry && IsSet\(ts_n\) && ts_n is Float\)/)
  assert.match(code, /while \(ts_i < ts_n\)/)
})

test('PI4 script files without module symbols support dynamic import tables', (t) => {
  const dir = workspace(t)
  const entry = join(dir, 'main.ts')
  writeFileSync(join(dir, 'plain.ts'), 'var scriptValue = 1')
  writeFileSync(entry, '// @ts-nocheck\nfunction load(path) { return import(path) }\nimport("./plain.js")')
  const result = compile({ entry, javaScriptSourceType: 'script' })
  assert.equal(result.ok, true, JSON.stringify(result.diagnostics))
  assert.match(result.code, /ts_runtime_getModuleNamespace\("ts_module_namespace\w*"\)/)
})

test('UR10 directional folds match Unicode 17 common and simple mappings', async () => {
  const { legacyFolds, unicodeFolds } = await import('../dist/frontend/regexp-folding.js')
  const { default: common } = await import('@unicode/unicode-17.0.0/Case_Folding/C/code-points.mjs')
  const { default: simple } = await import('@unicode/unicode-17.0.0/Case_Folding/S/code-points.mjs')
  assert.deepEqual(unicodeFolds, new Map([...common, ...simple]))
  assert.equal(unicodeFolds.get(0x212a), 0x6b)
  assert.equal(legacyFolds.has(0x212a), false)
  assert.equal(legacyFolds.has(0xdf), false)
  assert.equal(legacyFolds.get(0x3c2), 0x3a3)
})

test('PF40 emits discarded method calls in order without storing the result', (t) => {
  const entry = join(workspace(t), 'entry.ts')
  writeFileSync(entry, 'const m = new Map<number, number>()\nm.set(1, 2)\nconst result = m.get(1)\n')
  const code = assertCode(entry)
  assert.match(code, /^\treturn /m)
  assert.match(code, /^ts_member_receiver := ts_m\nts_runtime_mapSet\(ts_member_receiver\)\(ts_member_receiver, 1\.0, 2\.0\)/m)
  assert.match(code, /ts_result := \(\(ts_member_receiver_2 := ts_m\), ts_runtime_mapGet\(ts_member_receiver_2\)\(ts_member_receiver_2, 1\.0\)/)
  assert.doesNotMatch(code, /ts_discard/)
})

test('NN4 isolates ordered scalar updates and retains the counted fallback', t => {
  const entry = join(workspace(t), 'region.ts')
  writeFileSync(entry, `let total = 1, other = 2
for (let i = 0; i < 4096; i++) { total += i * 0.5; total -= 0.25 }
for (let i = 0; i < 4096; i++) { total += i; other += i }
for (let i = 0; i < 4096; i++) { if (i === 2) break; total += i }
for (let i = 0; i < 4096; i++) total += Math.sin(i)
for (let i = 0; i < 2000001; i++) total += i`)
  const result = compile({ entry })
  assert.equal(result.ok, true)
  assert.equal(result.code.match(/:= ts_numeric_region/g)?.length, 1)
  assert.match(result.code, /ts_numeric_region\(ts_total\).*is Float\)\n    ts_total := ts_region_result\nelse\nLoop 4096/)
})

test('PF42 and PF44 inline closed arithmetic arrows while retaining captures and effects', t => {
  const entry = join(workspace(t), 'arrays.ts')
  writeFileSync(entry, `const xs = [1, 2, 3]
let offset = 1
const sum = xs.map(x => x * 3).filter(x => x > 4).reduce((a, b) => a + b, 2)
xs.map(x => x + offset)
xs.map(x => { offset++; return x + 1 })
xs.reduce((a, b) => a + b)
xs.filter((x, i) => x > i)`)
  const code = assertCode(entry)
  assert.equal(code.match(/offset := slot - 1/g)?.length, 3)
  assert.equal(code.match(/^ts_callback\w*\(items,/gm)?.length, 3)
  assert.match(code, /ts_runtime_arrayMap\(ts_array_receiver, ts_runtime_functionSource/)
  assert.match(code, /ts_runtime_arrayReduce\(ts_array_receiver_\d+, ts_runtime_functionSource/)
  assert.match(code, /ts_runtime_arrayFilter\(ts_array_receiver_\d+, ts_runtime_functionSource/)
})

test('PF45 prunes unused Map resolvers and avoids a tail trampoline for returned lookups', t => {
  const entry = join(workspace(t), 'lookup.ts')
  writeFileSync(entry, 'function read(m: Map<number, number>, key: number) { return m.get(key) }\n')
  const code = assertCode(entry)
  assert.match(code, /ts_runtime_mapGet\(receiver, probe := false\) \{/)
  assert.doesNotMatch(code, /ts_runtime_map(?:Set|Delete)\(receiver,|ts_runtime_tailLoop\(/)
})

test('PF46 probes stable Map operations only in closed array loops', t => {
  const entry = join(workspace(t), 'map-loop.ts')
  writeFileSync(entry, `let m = new Map<number, number>()
const values = [1, 2, 3]
let sum = 0
for (const k of values) m.set(k, k * 3)
for (const k of values) sum += m.get(k)!
for (const k of values) m.delete(k)
for (const k of values) { m = new Map(); m.set(k, k) }
for (const k of values) m.set(k, Math.sin(k))
for (const k of values) { m.get(k); values.push(k) }`)
  const code = assertCode(entry)
  assert.equal(code.match(/ts_runtime_map\w+\(ts_m, true\)/g)?.length, 3)
  assert.match(code, /ts_map_slot := ts_m\.Lookup\.Get\(ts_map_index, false\)/)
  assert.match(code, /ts_map_linear_2 := false.*ts_runtime_arithmetic/)
})

test('AO01–04 specialize private aliases and reject escape, missing coverage and effects', t => {
  const entry = join(workspace(t), 'local.ts')
  const prefix = `const xs = [2, 5, 2], ys = [3]
const m = new Map<number, number>()
const alias = m
let sum = 0
`
  const fill = 'for (const k of xs) alias.set(k, k * 3)\n'
  const read = 'for (const k of xs) sum += m.get(k)!\n'
  function build(source) {
    writeFileSync(entry, prefix + source)
    return assertCode(entry)
  }
  const code = build(fill + read)
  assert.match(code, /ts_private_map\w* := Map\(\)/)
  const mapped = compile({ entry, sourceMap: true })
  assert.equal(mapped.code, code)
  assert.ok(mapped.sourceMap.some(s => s.line === 6 && code.split('\n')[s.generatedLine - 1].includes('ts_private_map')))
  for (const other of [
    fill + read + 'const copy = [alias]',
    fill + read + 'function expose() { return m }',
    fill + read + 'alias.entries()',
    fill + read.replace('of xs', 'of ys'),
    fill.replace('k * 3', 'Math.sin(k)') + read,
    fill + 'if (sum) m.clear()\n' + read,
  ]) assert.doesNotMatch(build(other), /:= Map\(\)\n\s*for ts_loop_value in ts_xs|ts_private_map\w* :=/)
})

test('AO05–07 fuse closed array chains with guarded species and preserve fallback', t => {
  const entry = join(workspace(t), 'pipeline.ts')
  const code = chain => {
    writeFileSync(entry, 'const xs = [1, 2, 3]; let visits = 0; const result = xs.' + chain)
    return assertCode(entry)
  }
  const fused = code('map(x => x * 3).filter(x => x % 2 === 0).reduce((s,x) => s - x, 7)')
  assert.doesNotMatch(fused, /ts_runtime_builtInPrototype/)
  writeFileSync(entry, 'function run(xs: number[]) { return xs.map(x => x * 3).reduce((s,x) => s - x, 7) }')
  assert.match(assertCode(entry), /descriptor.Get == ctor.ts_runtime_originalSpecies/)
  assert.match(fused, /items := ts_callback_2\(ts_callback\(items\)\)/)
  for (const other of ['map(x => ++visits).reduce((s,x) => s+x, 0)',
    'map(x => x*2).reduce((s,x) => s+x)', 'filter(x => x % 0 === 0).reduce((s,x) => s+x, 1)'])
    assert.doesNotMatch(code(other), /descriptor.Get == ctor.ts_runtime_originalSpecies/)
})

test('AO06 batches ordered dense reductions and excludes mutation and cross-target updates', t => {
  const entry = join(workspace(t), 'batch.ts')
  const code = body => {
    writeFileSync(entry, `let total = 0, other = 0
const xs = [1,2,3]
for (let i = 0; i < 400; i++) {
  for (const x of xs) { ${body} }
}`)
    return assertCode(entry)
  }
  const fast = code('total += x * (i + 1)')
  assert.match(fast, /storage := Buffer\(items.Length \* 8\)/)
  assert.match(fast, /f2410f10[0-9a-f]{2}c0/)
  assert.match(fast, /ts_i := 400.0/)
  writeFileSync(entry, `const xs = new Array<number>(4)
let sum = 0
for (let i = 0; i < 300; i++) for (const x of xs) sum += x * i`)
  assert.match(assertCode(entry), /ts_runtime_arithmetic\("\+", ts_sum, ts_runtime_arithmetic\("\*", ts_x, ts_i\)\)/)
  for (const body of ['total += x; xs.push(x)', 'total += x; other += i', 'total += other * x'])
    assert.doesNotMatch(code(body), /storage := Buffer\(items.Length/)
})

test('AO08 round trips all packed Unicode case mappings and CLDR language groups', async () => {
  const { unicodeCaseRuntime } = await import('../dist/backend/unicode-case-runtime.js')
  const { uppercaseData, lowercaseData } = await import('../dist/backend/unicode-case-data.js')
  const { intlLocaleRuntime } = await import('../dist/backend/intl-runtime.js')
  const { languageGroups } = await import('../dist/backend/locale-data.js')
  const payload = (runtime, name) => [...runtime.split('ts_runtime_' + name + '() {').at(-1)
    .split('\n}')[0].matchAll(/data [.:]= "([^"]+)"/g)].map(m => m[1]).join('')
  const hex = n => n.toString(16).toUpperCase().padStart(4, '0')
  for (const [name, original] of [['uppercaseData', uppercaseData], ['lowercaseData', lowercaseData]]) {
    const packed = payload(unicodeCaseRuntime, name)
    assert.ok(packed.length < original.length / 2)
    const rows = packed.split(';').flatMap(row => {
      const fields = row.split(':')
      if (fields.length === 2) return [row]
      const [point, stride, count, delta] = fields.map(Number)
      return Array.from({ length: count }, (_, i) => hex(point + i * stride) + ':' + hex(point + i * stride + delta))
    })
    assert.deepEqual(rows, original.split(';').filter(Boolean))
  }
  const data = payload(intlLocaleRuntime.replace('Default(language) {', 'Default() {'), 'intlLanguageDefault')
  const decoded = {}, slots = new Set()
  for (const row of data.split(';')) {
    const [label, codes] = row.split(':')
    const group = []
    let slot = -1, scale = 1
    for (const char of codes) {
      const point = char.charCodeAt(0)
      slot += (point - (point >= 97 ? 97 : 65)) * scale
      if (point >= 97) { scale *= 30; continue }
      assert.ok(slot >= 0 && slot < 26 ** 3 && !slots.has(slot))
      slots.add(slot)
      group.push(String.fromCharCode(97 + Math.floor(slot / 676), 97 + Math.floor(slot / 26) % 26, 97 + slot % 26))
      scale = 1
    }
    assert.equal(scale, 1)
    decoded[label.toLowerCase()] = group.join(' ')
  }
  assert.deepEqual(decoded, languageGroups)
  const { extensionAliases, likelySubtags, variantAliases, numberingDigits } = await import('../dist/backend/locale-data.js')
  for (const [name, table] of [['intlExtensionAlias', extensionAliases], ['intlLikelyTag', likelySubtags], ['intlVariantAlias', variantAliases]]) {
    const rows = payload(intlLocaleRuntime.replace(name + '(key) {', name + '() {'), name)
    assert.deepEqual(Object.fromEntries(rows.split(';').map(row => row.split(':'))), table)
  }
  const { intlLocalesRuntime } = await import('../dist/backend/intl-runtime.js')
  const digits = JSON.parse('[' + intlLocalesRuntime.match(/sets := Map\(([^)]+)\)/)[1] + ']')
  const sets = {}
  for (let i = 0; i < digits.length; i += 2) {
    const first = digits[i + 1]
    sets[digits[i]] = typeof first === 'number' ? Array.from({ length: 10 }, (_, n) => String.fromCodePoint(first + n)).join('') : first
  }
  assert.deepEqual(sets, numberingDigits)
})

test('AO04 indexed private maps require proven key coverage independent of length and key identity', t => {
  const entry = join(workspace(t), 'indexed.ts')
  const source = `const xs = [1, 2, 2, 3]
const table = new Map<number, number>()
let sum = 1
for (let j = 0; j < 5; j++) {
  for (let i = 0; i < 4; i++) table.set(xs[i]!, 7)
  for (let k = 0; k < 3; k++) sum += table.get(xs[k]!)!
  sum += table.size
}`
  function build(input) {
    writeFileSync(entry, input)
    return assertCode(entry)
  }
  const fast = build(source)
  assert.match(fast, /ts_indexed_map := Map\(\)/)
  assert.match(fast, /Loop 4 \{[\s\S]*ts_normalized_keys\)\[A_Index\][\s\S]*ts_i := 4\.0/)
  assert.doesNotMatch(fast, /ts_map_operand/)
  const reset = source.replace('for (let i', 'table.clear(); for (let i')
  assert.match(build(reset), /ts_map_operand.Push[\s\S]*ts_map_operand\)\[A_Index\]/)
  assert.doesNotMatch(build(reset.replace('k++', 'k += 2')), /ts_map_operand/)
  assert.doesNotMatch(build(reset.replaceAll('< 4', '< 70000').replace('k < 3', 'k < 70000')), /ts_map_operand/)
  for (const input of [source.replace('i++', 'i += 2'), source.replace('k < 3', 'k < 5'),
    source.replace('for (let k', 'table.clear(); for (let k'), source.replace('xs[k]', 'xs[k + 1]'),
    source + '\nconst expose = () => table', source.replace('7)', 'Math.random())')])
    assert.doesNotMatch(build(input), /ts_indexed_map := Map\(\)/)
})

test('AO03 snapshots bare arguments and array elements before later calls can mutate them', t => {
  const entry = join(workspace(t), 'order.ts')
  writeFileSync(entry, `let reads = 0
function step() { return ++reads }
const xs = [reads, step(), reads]
xs.push(step(), reads, step(), reads)`)
  const code = assertCode(entry)
  assert.equal(code.match(/ts_runtime_snapshot\(ts_reads\)/g)?.length, 2)
})

test('AO08 private key normalization resolves its own runtime dependencies', async () => {
  const { linkProgram } = await import('../dist/backend/runtime-linker.js')
  const link = name => linkProgram({ runtime: new Set([name]), statements: [] }, '', 'ts_runtime_' + name + '()').join('\n')
  const helpers = link('privateKeys')
  assert.match(helpers, /^ts_runtime_collectionKey\(value\) \{/m)
  assert.doesNotMatch(helpers, /ts_runtime_keyedIntrinsic/)
  assert.match(link('privateSize'), /^ts_runtime_keyedIntrinsic\(label\) =>/m)
  assert.doesNotMatch(helpers, /^ts_runtime_map(?:Clear|Set|Get|Delete)\(/m)
  assert.doesNotMatch(link('integerKeys'), /ts_runtime_keyedIntrinsic/)
  assert.equal(link('snapshot').trim(), 'ts_runtime_snapshot(value) => value')
})

test('AO03 native conversions need a snapshot only when evaluating the operand can write', t => {
  const entry = join(workspace(t), 'conversion.ts')
  writeFileSync(entry, `import { Buffer, NumGet } from 'type-ahk/ahk'
let block = new Buffer(4)
let i = 1
function replace() { block = new Buffer(8); return 1 }
const first = NumGet(block, i + 1, 'UChar')
const second = NumGet(block, replace(), 'UChar')`)
  const code = assertCode(entry)
  assert.match(code, /NumGet\(ts_block, Integer\(\(ts_i \+ 1.0\)\)/)
  assert.match(code, /NumGet\(ts_runtime_snapshot\(ts_block\), Integer\(ts_replace\(\)\)/)
})

test('AO08 closed arrays keep alias identity and do not import dynamic dispatch', t => {
  const code = assertCode(join(fixtures, 'closed-arrays.ts'))
  assert.ok(Buffer.byteLength(code) < 2000)
  assert.match(code, /items\.Clone\(\)/)
  assert.doesNotMatch(code, /ts_runtime_dynamicRead/)
  const entry = join(workspace(t), 'open.ts')
  function build(source) {
    writeFileSync(entry, source)
    return assertCode(entry)
  }
  assert.match(build('const a = [1,,3]; const n = a[1]'), /ts_runtime_undefined\(\)/)
  for (const source of [
    'const a = [1]; const offset = 0; const copy = a.slice(offset)',
    'const a = [1]; const copy = a.slice(0.25)',
    'const a = [1]; const alias = a; Object.freeze(alias); a.push(2)',
    'function append(a: number[]) { return a.push(2) }',
    'let a = [1]; a = [2]; a.push(3)',
    'const a = [1]; const index = 0; const n = a[index]',
    'const a = [1]; const x = [a]; a.push(3)',
  ]) assert.match(build(source), /ts_runtime_dynamicRead/)
})

test('AO05 map blocks with live writes keep length and read each position again', t => {
  const entry = join(workspace(t), 'visit.ts')
  const build = body => {
    writeFileSync(entry, `const xs = [1, 2]; const ys = xs.map((v, i, a) => { ${body} })`)
    return assertCode(entry)
  }
  const indexed = build('if (i === 0) a.push(4); return v + i')
  assert.match(indexed, /slot := A_Index[\s\S]*ts_a := items[\s\S]*mapped := ts_runtime_arithmetic/)
  assert.doesNotMatch(indexed, /Loop Min\(length, [0-9]+\) \{\s+slot := A_Index/)
  const bounded = build('if (i === 0) a.push(4); if (3 === i) a.length = 1; return v + 2')
  assert.match(bounded, /Loop Min\(length, 4\)[\s\S]*offset := 4[\s\S]*if slot > length/)
  for (const body of ['if (i === v) a.push(4); return v + 2', 'if (i === 1) a.push(4); else a.push(5); return v + 2'])
    assert.doesNotMatch(build(body), /Loop Min\(length, [0-9]+\) \{\s+slot := A_Index/)
  for (const body of [
    'if (v) return i; return v + i',
    'const next = () => v + i; return next()',
    'let n = v; n++; return n + i',
    'if (i) throw new Error(); return v * 2',
  ]) assert.match(build(body), /ts_runtime_arrayMap\(ts_array_receiver/)
})

test('AO04/06/07 forward only complete stores by key, with sign and method guards', t => {
  const entry = join(workspace(t), 'fold.ts')
  const example = `const values = [0, 2, 1, 2]
const other = [1, 2]
const m = new Map<number,number>()
let product = 1
for (let pass = 0; pass < 301; pass++) {
  for (const n of values) m.set(n, n + 1)
  for (const n of values) m.set(n, n - 4)
  for (const n of values) product *= m.get(n)!
}`
  const build = source => {
    writeFileSync(entry, source)
    return assertCode(entry)
  }
  const fast = build(example)
  assert.match(fast, /ts_runtime_integerKeys\(ts_values, true\)/)
  assert.match(fast, /ts_runtime_numberNegative\(value\)/)
  assert.match(fast, /ts_product \*= \(ts_loop_value_3 - 4.0\)/)
  assert.match(fast, /ts_numeric_region\(ts_product, ts_values\)/)
  assert.match(fast, /ts_runtime_mapGet\(ts_m, true\)/)
  for (const source of [
    example.replace('n - 4', 'Math.random()'),
    example.replace('of values) product', 'of other) product'),
    example.replace('of values) product', 'of values) { m.clear(); product').replace('get(n)!', 'get(n)! }'),
    example.replace('n - 4', 'pass + n'),
    example + '\nconst capture = () => m',
  ]) assert.doesNotMatch(build(source), /ts_runtime_integerKeys\(ts_values, true\)/)
})

test('AO05 fused stages share only the element binding and keep the accumulator distinct', t => {
  const entry = join(workspace(t), 'shared.ts')
  writeFileSync(entry, `const xs = [2,3,4]
const out = xs.map(n => n*n).filter(k => k%3 === 1).map(x => x-1).reduce((sum,v) => sum-v, 4)`)
  const code = assertCode(entry)
  const region = code.slice(code.indexOf('complete := true'), code.indexOf('if complete'))
  assert.match(region, /for ts_v in items/)
  assert.match(region, /ts_v := \(ts_v \* ts_v\)/)
  assert.match(region, /Mod\(ts_v, 3.0\)/)
  assert.match(region, /ts_sum := \(ts_sum - ts_v\)/)
})

test('AO07 only hoists numeric reductions on stable arrays and private copies', t => {
  const nested = assertCode(join(fixtures, 'array-invariants/main.ts'))
  assert.equal(nested.match(/ts_runtime_invariantNumbers\(ts_input/g)?.length, 2)
  const entry = join(workspace(t), 'invariant.ts')
  const program = `const xs = [2, 3, 4]
const extra = 6
let sum = 0
for (let j = 0; j < 7; j++) {
  const copy = xs.slice()
  const ys = copy.map((v, i, a) => {
    if (i === 0) a[1] = extra + v
    return v * 3
  })
  sum += ys.reduce((acc, v) => acc + v, 1)
}`
  function build(source) {
    writeFileSync(entry, source)
    return assertCode(entry)
  }
  const code = build(program)
  assert.match(code, /ts_runtime_invariantNumbers\(ts_xs\)/)
  assert.match(code, /ts_array_operand := ts_callback_2[\s\S]*while \(ts_j < 7\.0\)/)
  assert.match(code, /IsSet\(ts_extra\)/)
  assert.match(build('const a=[2,3]; let s=0; for(let j=0;j<4;j++) s+=a.reduce((x,y)=>x*y,1)'),
    /ts_runtime_invariantNumbers\(ts_a\)/)
  for (const change of [
    program.replace('extra + v', 'j + v'), program.replace('extra + v', 'sum + v'),
    program.replace('extra + v', 'Math.random()'), program.replace('a[1]', 'xs[1]'),
    program.replace('copy.map', 'xs.map'), program.replace('j < 7', 'j < 0'),
    program.replace('return v', 'sum++; return v'), program.replace('a[1]', 'a[j]'),
    program.replace('sum +=', 'xs.push(1); sum +='),
  ]) assert.doesNotMatch(build(change), /ts_array_operand/)
})

test('TS145 follows bound functions and cycles without interpreting literals or property names as roots', async () => {
  const { linkRuntime } = await import('../dist/backend/runtime-linker.js')
  const helpers = [
    'ts_runtime_A() => ts_runtime_B.Bind()\nts_runtime_B() => ts_runtime_A()',
    'ts_runtime_Dead() => 0',
    'class ts_runtime_Base {\n}\nclass ts_runtime_Child extends ts_runtime_Base {\n    Run() => ts_runtime_A()\n}',
  ]
  const output = linkRuntime(helpers, 'f := TS_RUNTIME_CHILD()\nx := f.ts_runtime_Dead\ny := "ts_runtime_Dead()" ; ts_runtime_Dead', false).join('\n')
  assert.match(output, /class ts_runtime_Base/)
  assert.match(output, /ts_runtime_B\(\) => ts_runtime_A/)
  assert.doesNotMatch(output, /Dead/)
  assert.deepEqual(linkRuntime(helpers, '', false), [])
  const startup = ['ts_runtime_Load() => 1\nts_runtime_Load()']
  assert.deepEqual(linkRuntime(startup, '', false), startup)
})

test('TS145 uses scalar leaves only for closed collection graphs', t => {
  const entry = join(workspace(t), 'graph.ts')
  const build = source => {
    writeFileSync(entry, source)
    return assertCode(entry)
  }
  for (const source of [
    'const m = new Map<string,number>()',
    'const m = new Map<number,number>(); m.set(1,2); const n = m.get(1)',
    'const a = [1, 3, 5]; const b = a.map(x => x + 2)',
    'const a = [1, 3, 5]; const b = a.reduce((x,y) => x + y, 0)',
  ]) {
    const code = build(source)
    assert.ok(Buffer.byteLength(code) < 30000)
    assert.doesNotMatch(code, /ts_runtime_(?:installArrayPrototype|IntlLocale|RegExp|dynamicInvoke)\b/)
  }
  for (const source of [
    'function run(xs: number[]) { return xs.map(x => x*2) }',
    'const m = new Map<number,number>(); const a = [m]; m.get(1)',
    'const m = new Map<number,number>(); Object.defineProperty(m, "get", { value: () => 1 }); m.get(1)',
    'const a = [1, 2]; const b = a.map(x => x+1); Object.setPrototypeOf(a, null)',
    'const a = [1, 2]; const f = () => a; const b = a.map(x => x + 1)',
    'const a = [1, 2]; const k = "constructor"; Reflect.get(a, k); a.map(x => x+1)',
  ]) assert.match(build(source), /ts_runtime_installArrayPrototype/)
})

test('TS145 deployed bytes and source positions use the linked program', () => {
  const clock = readFileSync(join(fixtures, '../../benchmark/fixtures/clock.ahk'))
  for (const group of ['compute', 'compute-mixed', 'array-changing']) {
    const entry = join(fixtures, '../../benchmark/fixtures', group + '.ts')
    const code = assertCode(entry)
    assert.ok(Buffer.byteLength(code) + 3 + clock.length <= 100000, group)
    assert.doesNotMatch(code, /ts_runtime_(?:IntlLocale|RegExp|installArrayPrototype)\b/)
    const mapped = compile({ entry, sourceMap: true })
    assert.equal(mapped.code, code)
    const lines = code.split('\n')
    assert.ok(mapped.sourceMap.length > 10)
    for (const m of mapped.sourceMap) assert.ok(lines[m.generatedLine - 1]?.trim())
    assert.ok(mapped.sourceMap.some(m => lines[m.generatedLine - 1].includes('BenchReport(')))
  }
})

test('TS145 WebView host code keeps both message codecs reachable', () => {
  const code = assertCode(join(fixtures, 'webview/main.ts'))
  for (const name of ['encodeJavaScript', 'decodeJavaScript']) {
    assert.equal(code.match(new RegExp('^ts_runtime_' + name + '\\(', 'gm'))?.length, 1)
  }
})

test('TS145 preserves external AHK access to helpers and opaque includes', t => {
  const root = workspace(t)
  const entry = join(root, 'main.ts')
  const library = join(root, 'host.ahk')
  writeFileSync(entry, "import { ReadHost } from './host.ahk'; const m = new Map<number,number>(); m.set(1, ReadHost())")
  writeFileSync(join(root, 'host.d.ahk.ts'), 'export declare function ReadHost(): number')
  writeFileSync(library, 'ReadHost() => 1')
  assert.doesNotMatch(assertCode(entry), /ts_runtime_installArrayPrototype/)
  for (const source of ['ReadHost() => TS_RUNTIME_arraySize([1])', '#Include other.ahk\nReadHost() => Other()']) {
    writeFileSync(library, source)
    assert.match(assertCode(entry), /^ts_runtime_arraySize\(/m)
  }
})
