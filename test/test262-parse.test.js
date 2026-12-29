import assert from 'node:assert/strict'
import test from 'node:test'
import { verifyParseFailure } from './test262-parse.js'
import { workspace } from './workspace-fixture.js'

test('EE2 and EE5 verify early-error source spans in strict scripts and modules', (t) => {
  const folder = workspace(t, 'type-ahk-parse-spec-')
  const file = String.raw`D:\corpus\test\case.js`
  const run = (source, mode) => verifyParseFailure({
    path: 'case.js', mode, negative: { type: 'SyntaxError' },
  }, file, source, folder)
  const script = run('function f(x, x) {}', 'strict')
  assert.equal(script.status, 'passed')
  assert.equal(script.diagnostic.code, 'TS2300')
  assert.equal(script.diagnostic.file, 'case.js')
  assert.equal(script.diagnostic.line, 1)
  assert.equal(run('export {};\nfunction f(x, x) {}', 'module').status, 'passed')
  assert.equal(run('function f(x, x) {}', 'raw').status, 'adaptation failure')
  assert.equal(run('unresolvedFunction()', 'strict').status, 'adaptation failure')
  const field = run('class C { field = arguments }', 'strict')
  assert.equal(field.status, 'passed')
  assert.equal(field.diagnostic.line, 1)
  const parameter = run('function f() { return import("./x.js") = 1; }', 'module')
  assert.equal(parameter.status, 'passed')
  assert.equal(parameter.diagnostic.line, 1)
})

test('EE6 escaped contextual class fields retain their JavaScript boundaries', async t => {
  const { javaScriptGrammar } = await import('../dist/frontend/javascript-grammar.js')
  const { compile } = await import('../dist/index.js')
  const { writeFileSync } = await import('node:fs')
  const entry = workspace(t) + '/fields.js'
  const source = String.raw`class C {
    g\u0065t /*
    */ a = 1
    static s\u0065t
    ['b'] = 2
    st\u0061tic
    method() {}
    get x() { return 'g\u0065t' }
  }`
  for (const goal of ['script', 'module']) {
    const result = javaScriptGrammar(entry, source, goal)
    assert.equal(result, source.replace('g\\u0065t', 'get;    ').replace('s\\u0065t', 'set;    ').replace('st\\u0061tic', 'static;    '))
    writeFileSync(entry, source)
    const compiled = compile({ entry, javaScriptSourceType: goal })
    assert.equal(compiled.ok, true, JSON.stringify(compiled.diagnostics))
  }
  assert.equal(javaScriptGrammar(entry, String.raw`class C { g\u0065t x() {} }`, 'script').code, 'AHK1010')
})

test('AW4 optional constructor probes and atomic index coercion', async t => {
  const { compile } = await import('../dist/index.js')
  const { writeFileSync } = await import('node:fs')
  const entry = workspace(t) + '/probe.ts'
  writeFileSync(entry, `// @ts-nocheck
    if (typeof OptionalArray !== 'undefined') new OptionalArray(OptionalArray.BYTES_PER_ELEMENT)
    Atomics.notify(new Int32Array(1), 0)`)
  const result = compile({ entry, javaScriptSourceType: 'script' })
  assert.ok(result.ok, JSON.stringify(result.diagnostics))
  const wait = result.code.slice(result.code.indexOf('ts_runtime_atomicWait(method,'))
  assert.match(wait, /duration := Max\(0, duration\)[\s\S]*?if !asynchronous && !ts_runtime_agentCanSuspend\(\)[\s\S]*?view.Read\(position\)/)
  assert.match(wait, /length := view.Count\s+position := ts_runtime_bufferIndex[^\n]*\s+if position >= length/)
})

test('M8 deleting super evaluates the key without property coercion', async t => {
  const { compile } = await import('../dist/index.js')
  const { writeFileSync } = await import('node:fs')
  const entry = workspace(t) + '/delete.ts'
  writeFileSync(entry, '// @ts-nocheck\nconst obj = { m(key) { return delete super[key] } }')
  const result = compile({ entry, javaScriptSourceType: 'script' })
  assert.ok(result.ok, JSON.stringify(result.diagnostics))
  assert.match(result.code, /return ts_runtime_deleteSuper\(ts_receiver\w*, ts_key\w*\)/)
})

test('NS4 reassigning a default function updates the module binding', async t => {
  const { compile } = await import('../dist/index.js')
  const { writeFileSync } = await import('node:fs')
  const dir = workspace(t)
  const entry = dir + '/entry.ts'
  writeFileSync(entry, '// @ts-nocheck\nimport("./lib.js").then(m => [m.default(), m.default])')
  writeFileSync(dir + '/lib.ts', '// @ts-nocheck\nexport default function fn() { fn = 2; return 1 }')
  const result = compile({ entry, javaScriptSourceType: 'module' })
  assert.ok(result.ok, JSON.stringify(result.diagnostics))
  assert.match(result.code, /global ts_default_export := ts_runtime_functionSource\(ts_implementation/)
  assert.match(result.code, /global ts_default_export\s+ts_default_export := 2\.0/)
  assert.match(result.code, /return ts_default_export\s*}/)
})

test('R4 dynamic reads preserve substituted receivers and boxed primitives', async t => {
  const { compile } = await import('../dist/index.js')
  const { writeFileSync } = await import('node:fs')
  const entry = workspace(t) + '/entry.ts'
  writeFileSync(entry, '// @ts-nocheck\nvar x = [1]; x = { length: 3 }; x.length; var y = new Object(42); y.m = String.prototype.charAt; y.m(0)')
  const result = compile({ entry, javaScriptSourceType: 'script' })
  assert.ok(result.ok, JSON.stringify(result.diagnostics))
  assert.match(result.code, /dynamicRead\(ts_runtime_scriptRead\("x"\), "length"\)/)
  assert.match(result.code, /dynamicWrite\(ts_runtime_scriptRead\("y"\), "m"/)
})

test('K3 and K4 tail positions and lexical write checks', async t => {
  const { compile } = await import('../dist/index.js')
  const { writeFileSync } = await import('node:fs')
  const entry = workspace(t) + '/bindings.ts'
  writeFileSync(entry, `// @ts-nocheck
    const run = function again(n) { return n ? again(n - 1) : n }
    const guarded = function guarded(n) { try { return guarded(n - 1) } catch { return n } }
    const write = () => { value = 2 }
    let value = 1
    const fixed = 0
    fixed = 1`)
  const result = compile({ entry, javaScriptSourceType: 'script' })
  assert.ok(result.ok, JSON.stringify(result.diagnostics))
  assert.equal(result.code.match(/return ts_runtime_tailLoop\(/g)?.length, 1)
  assert.match(result.code, /IsSet\(ts_value\)/)
  assert.match(result.code, /ts_runtime_immutableBinding\("fixed", 1\.0\)/)
})

test('NS5 discover re-exports and reject invalid JavaScript at the correct phase', async t => {
  const { moduleRequests } = await import('./test262-imports.js')
  const { compile } = await import('../dist/index.js')
  const { writeFileSync } = await import('node:fs')
  const dir = workspace(t)
  const entry = dir + '/entry.ts'
  const source = 'export * as default from "./lib.js"; import("./other.js"); import(path)'
  const { computed, specifiers } = moduleRequests(entry, source)
  assert.deepEqual([...specifiers], ['./lib.js', './other.js'])
  assert.ok(computed)
  writeFileSync(dir + '/lib.ts', '// @ts-nocheck\nvar f; function f() {}')
  writeFileSync(entry, '// @ts-nocheck\nexport * as ns from "./lib.js"')
  const result = compile({ entry, javaScriptSourceType: 'module' })
  assert.equal(result.diagnostics[0].code, 'AHK1011')
  writeFileSync(entry, '// @ts-nocheck\nimport("./lib.js")')
  const dynamic = compile({ entry, javaScriptSourceType: 'script' })
  assert.ok(dynamic.ok, JSON.stringify(dynamic.diagnostics))
  assert.match(dynamic.code, /throw ts_runtime_SyntaxError\("Identifier 'f' has already been declared"\)/)
})

test('EE8 and EE9 JavaScript lexical and property rules', async t => {
  const { javaScriptGrammar } = await import('../dist/frontend/javascript-grammar.js')
  const { compile } = await import('../dist/index.js')
  const { writeFileSync } = await import('node:fs')
  const entry = workspace(t) + '/grammar.ts'
  const text = '<!-- hi\nconst s = "-->";\n--> end'
  assert.equal(javaScriptGrammar(entry, text, 'script'), '//-- hi\nconst s = "-->";\n//> end')
  assert.equal(javaScriptGrammar(entry, text, 'module').code, 'AHK1010')
  const input = '// @ts-nocheck\nclass A { #x; read(a) { return a?.#x } }'
  writeFileSync(entry, input + '\nconst o = { 0x20000000000001n: delete (1 + 2) }')
  const result = compile({ entry, javaScriptSourceType: 'script' })
  assert.ok(result.ok, JSON.stringify(result.diagnostics))
  assert.match(result.code, /"9007199254740993"/)
  assert.equal(compile({ entry }).ok, false)
  writeFileSync(entry, input.replace('#x;', ''))
  assert.equal(compile({ entry, javaScriptSourceType: 'script' }).ok, false)
})

test('NS5 a class referenced before declaration remains uninitialized until evaluation', async t => {
  const { compile } = await import('../dist/index.js')
  const { writeFileSync } = await import('node:fs')
  const entry = workspace(t) + '/entry.ts'
  writeFileSync(entry, '// @ts-nocheck\nexport function read() { return typeof C } read(); export class C {} function reset(){ C = null }')
  const result = compile({ entry, javaScriptSourceType: 'module' })
  assert.ok(result.ok, JSON.stringify(result.diagnostics))
  assert.doesNotMatch(result.code, /class ts_C \{/)
  assert.match(result.code, /global ts_C\s+ts_C := ts_runtime_null/)
})

test('static constructor is a method and computed prototype definitions check configurability', async t => {
  const { compile } = await import('../dist/index.js')
  const { writeFileSync } = await import('node:fs')
  const entry = workspace(t) + '/entry.ts'
  writeFileSync(entry, '// @ts-nocheck\nclass C { static constructor() {} constructor() {} } class D { static ["prototype"]() {} }')
  const result = compile({ entry, javaScriptSourceType: 'script' })
  assert.ok(result.ok, JSON.stringify(result.diagnostics))
  assert.match(result.code, /static ts_runtime_constructorMember\(/)
  assert.match(result.code, /ts_runtime_defineClassMethod\(ts_D, "ts_member_prototype"/)
})

test('Test262Error has a distinct prototype available to the uncaught exception observer', async t => {
  const { compile } = await import('../dist/index.js')
  const { writeFileSync } = await import('node:fs')
  const { adaptDefaultHarness } = await import('./test262-harness.js')
  const entry = workspace(t) + '/entry.ts'
  const sta = adaptDefaultHarness('sta.js', 'function Test262Error(message) {\n  this.message = message;\n};\n\nfunction $DONOTEVALUATE() {}')
  for (const javaScriptSourceType of ['script', 'module']) {
    writeFileSync(entry, '// @ts-nocheck\n' + sta + '\nthrow new Test262Error()')
    const result = compile({ entry, javaScriptSourceType })
    assert.ok(result.ok, JSON.stringify(result.diagnostics))
    assert.match(result.code, /global ts_Test262Error := ts_class_factory/)
    assert.match(result.code, /throw ts_runtime_construct\(ts_Test262Error\)/)
  }
})

test('GO6 script writes use global descriptors and class methods can replace earlier definitions', async t => {
  const { compile } = await import('../dist/index.js')
  const { writeFileSync } = await import('node:fs')
  const entry = workspace(t) + '/entry.ts'
  writeFileSync(entry, `// @ts-nocheck
"use strict"
Object = 12; const after = Object; NaN = 4;
if (false) var visited = true;
const empty = !visited;
var values = {length: 2}
var values = []
const size = values.length;
class C { ['constructor']() {} ['constructor']() {} }`)
  const result = compile({ entry, javaScriptSourceType: 'script' })
  assert.ok(result.ok, JSON.stringify(result.diagnostics))
  assert.match(result.code, /ts_runtime_scriptWrite\("NaN", true, 4\.0\)/)
  assert.match(result.code, /ts_runtime_truthy\(ts_runtime_scriptRead\("visited"\)\)/)
  assert.match(result.code, /ts_runtime_dynamicRead\(ts_runtime_scriptRead\("values"\), "length"\)/)
  assert.match(result.code, /ts_after := ts_runtime_scriptRead\("Object"\)/)
  assert.equal(result.code.match(/ts_runtime_defineClassMethod\(ts_C.Prototype, "ts_runtime_constructorMember"/g)?.length, 2)
})

test('super property writes and optional calls preserve the home object', async t => {
  const { compile } = await import('../dist/index.js')
  const { writeFileSync } = await import('node:fs')
  const entry = workspace(t) + '/entry.ts'
  writeFileSync(entry, '// @ts-nocheck\nclass A { m() {} } class B extends A { f() { super.m?.(); super.x = 1 } }')
  const result = compile({ entry, javaScriptSourceType: 'script' })
  assert.ok(result.ok, JSON.stringify(result.diagnostics))
  assert.match(result.code, /ts_runtime_superMethod\(ts_B.Prototype, ts_receiver/)
  assert.match(result.code, /ts_runtime_superWrite\(ts_B.Prototype, ts_receiver/)
})

test('GO7 a var initializer writes the catch parameter while preserving the outer binding', async t => {
  const { compile } = await import('../dist/index.js')
  const { writeFileSync } = await import('node:fs')
  const entry = workspace(t) + '/entry.ts'
  writeFileSync(entry, `// @ts-nocheck
var outer = 1
try { throw 2 } catch (outer) { var outer = 3; for (var outer of [4]) {} }
const after = outer`)
  const result = compile({ entry, javaScriptSourceType: 'script' })
  assert.ok(result.ok, JSON.stringify(result.diagnostics))
  assert.match(result.code, /catch Any as (ts_outer\w*) \{\s*\1 := 3\.0/)
  assert.equal(result.code.match(/ts_runtime_scriptWrite\("outer"/g)?.length, 1)
  assert.match(result.code, /ts_after := ts_runtime_scriptRead\("outer"\)/)
})

test('named class expressions cannot read their own name as their base', async t => {
  const { compile } = await import('../dist/index.js')
  const { writeFileSync } = await import('node:fs')
  const entry = workspace(t) + '/entry.ts'
  writeFileSync(entry, '// @ts-nocheck\nconst C = class X extends (X) {}')
  const result = compile({ entry, javaScriptSourceType: 'script' })
  assert.ok(result.ok, JSON.stringify(result.diagnostics))
  assert.match(result.code, /ts_runtime_createClass\(ts_runtime_unboundName\("X"\)/)
})

test('GO8 script property writes can replace a builtin through a global alias', async t => {
  const { compile } = await import('../dist/index.js')
  const { writeFileSync } = await import('node:fs')
  const entry = workspace(t) + '/entry.ts'
  writeFileSync(entry, '// @ts-nocheck\nvar alias = globalThis; alias.Object = 1; const now = Object')
  const result = compile({ entry, javaScriptSourceType: 'script' })
  assert.ok(result.ok, JSON.stringify(result.diagnostics))
  assert.match(result.code, /ts_now := ts_runtime_scriptRead\("Object"\)/)
})

test('EE10 restores JavaScript groupings and source positions after TS parser ambiguity', async t => {
  const { compile } = await import('../dist/index.js')
  const { writeFileSync } = await import('node:fs')
  const entry = workspace(t) + '/grouping.js'
  for (const [goal, text] of [
    ['script', 'var x; for ([x="x" in {}] of [[]]) {}'],
    ['script', 'async function await() {}\nawait instanceof Function'],
    ['module', 'export let x = await { function() {} }; export let y = await { function() {} };'],
    ['module', 'new import.meta()'],
  ]) {
    writeFileSync(entry, text)
    const result = compile({ entry, javaScriptSourceType: goal })
    assert.equal(result.ok, true, JSON.stringify(result.diagnostics))
  }
  writeFileSync(entry, 'var x; for ([x="x" in {}] of [[]]) {}\nwith ({}) { x }')
  const failure = compile({ entry, javaScriptSourceType: 'script' })
  assert.equal(failure.ok, false)
  assert.equal(failure.diagnostics[0].line, 2)
  assert.equal(failure.diagnostics[0].column, 1)
})

test('script block locals after a captured loop stay local to the continuation', async t => {
  const { compile } = await import('../dist/index.js')
  const { writeFileSync } = await import('node:fs')
  const entry = workspace(t) + '/capture.ts'
  writeFileSync(entry, `// @ts-nocheck
    for (const x of [1]) { const read = () => x; read() }
    { let flag = false; const read = () => flag; flag = true; read() }`)
  const result = compile({ entry, javaScriptSourceType: 'script' })
  assert.equal(result.ok, true)
  assert.match(result.code, /local ts_flag := false/)
  assert.doesNotMatch(result.code, /global ts_flag\b/)
})

test('script lexical declarations can shadow builtins independently of the global object', async t => {
  const { compile } = await import('../dist/index.js')
  const { writeFileSync } = await import('node:fs')
  const entry = workspace(t) + '/shadow.ts'
  writeFileSync(entry, '// @ts-nocheck\nlet Array; const local = Array; const builtin = this.Array')
  const result = compile({ entry, javaScriptSourceType: 'script' })
  assert.ok(result.ok, JSON.stringify(result.diagnostics))
  assert.match(result.code, /ts_local := ts_Array/)
  assert.match(result.code, /ts_builtin := .*ts_runtime_globalObject/)
})

test('script throw evaluates unresolved identifiers at runtime', async t => {
  const { compile } = await import('../dist/index.js')
  const { writeFileSync } = await import('node:fs')
  const entry = workspace(t) + '/throw.ts'
  writeFileSync(entry, '// @ts-nocheck\nfunction resolve() { throw missing }')
  const result = compile({ entry, javaScriptSourceType: 'script' })
  assert.ok(result.ok, JSON.stringify(result.diagnostics))
  assert.match(result.code, /ts_runtime_scriptRead\("missing"\)/)
})

test('EE11 checks strict call targets without executing the input', t => {
  const folder = workspace(t)
  for (const text of ['f() = 1', '++f()', 'for (f() of []) {}']) {
    const result = verifyParseFailure({ path: 'target.js', mode: 'strict', negative: { type: 'SyntaxError' } },
      'target.js', text, folder)
    assert.equal(result.status, 'passed')
    assert.equal(result.diagnostic.line, 1)
  }
})

test('EE12 preserves global checks, empty with and immutable updates', async t => {
  const { compile } = await import('../dist/index.js')
  const { writeFileSync } = await import('node:fs')
  const entry = workspace(t) + '/script.ts'
  function lower(text) {
    writeFileSync(entry, '// @ts-nocheck\n' + text)
    const result = compile({ entry, javaScriptSourceType: 'script' })
    assert.ok(result.ok, JSON.stringify(result.diagnostics))
    return result.code
  }
  assert.match(lower('with ({}) {}'), /ts_runtime_emptyWith\(ts_runtime_/)
  assert.match(lower('let undefined;'), /ts_runtime_checkGlobalLexical\("undefined"\)/)
  assert.match(lower('"use strict"; x = (this.x = 1)'), /scriptWriteResolved\("x", ts_runtime_scriptHas\("x"\)/)
  assert.match(lower('for (const i=0;i<1;i++) {}'), /immutableBinding\("i"/)
})

test('namespace star conflicts and cyclic forwarding use the linker result', async t => {
  const { compile } = await import('../dist/index.js')
  const { writeFileSync } = await import('node:fs')
  const root = workspace(t)
  const write = (file, text) => writeFileSync(root + '/' + file + '.ts', '// @ts-nocheck\n' + text)
  write('left', 'export const a = 1, both = 2')
  write('right', 'export const b = 1, both = 3')
  write('star', 'export * from "./left.js"; export * from "./right.js"')
  write('main', 'import * as ns from "./star.js"; Object.keys(ns)')
  const run = () => compile({ entry: root + '/main.ts', javaScriptSourceType: 'module' })
  const result = run()
  assert.ok(result.ok, JSON.stringify(result.diagnostics))
  assert.doesNotMatch(result.code, /"both", ts_module_export/)
  assert.match(result.code, /"a", ts_module_export/)
  write('right', 'export { a } from "./star.js"')
  write('star', 'export * from "./right.js"; export * from "./left.js"')
  write('main', 'import { a } from "./star.js"; const value = a')
  const cycle = run()
  assert.ok(cycle.ok, JSON.stringify(cycle.diagnostics))
})

test('literal evaluation caches, alias guards and function bindings', async t => {
  const { compile } = await import('../dist/index.js')
  const { writeFileSync } = await import('node:fs')
  const entry = workspace(t) + '/eval.ts'
  writeFileSync(entry, `// @ts-nocheck
    var alias = eval
    alias("'use strict'; var arguments;")
    function tag(x) { return x }
    eval("tag\`hello\`")
    var fn = function self() { return self }
    Function("arguments = 1")()`)
  const result = compile({ entry, javaScriptSourceType: 'script' })
  assert.ok(result.ok, JSON.stringify(result.diagnostics))
  assert.match(result.code, /ts_indirect_eval/)
  assert.match(result.code, /ts_function_factory/)
  assert.match(result.code, /Templates :=/)
  assert.match(result.code, /ts_arguments := 1\.0/)
})

test('heritage captures and local function redeclarations preserve binding identity', async t => {
  const { compile } = await import('../dist/index.js')
  const { writeFileSync } = await import('node:fs')
  const entry = workspace(t) + '/class.ts'
  writeFileSync(entry, `// @ts-nocheck
    let read; class C extends (read = () => C, Object) {}
    C = null
    function use() { var item = 1; return item; function item() {} }`)
  const result = compile({ entry, javaScriptSourceType: 'script' })
  assert.ok(result.ok, JSON.stringify(result.diagnostics))
  assert.match(result.code, /return ts_heritage_class/)
  assert.match(result.code, /local ts_item := ts_runtime_functionSource\(ts_implementation/)
  assert.match(result.code, /ts_item := 1\.0/)
})

test('module discovery includes literal eval imports', async () => {
  const { moduleRequests } = await import('./test262-imports.js')
  const { specifiers } = moduleRequests('main.js', `eval("import('./lib.js');")`)
  assert.deepEqual([...specifiers], ['./lib.js'])
})

test('scalar loop tables exclude calls with observable effects', async t => {
  const { compile } = await import('../dist/index.js')
  const { writeFileSync } = await import('node:fs')
  const entry = workspace(t) + '/main.ts'
  for (const effect of ['', 'calls++;']) {
    writeFileSync(entry, `// @ts-nocheck
      var calls = 0;
      function lookup(n) { var alphabet = 'ab'; ${effect} return alphabet[n & 1]; }
      for (var n = 0; n <= 15; n++) {
        var s = '' + lookup(n);
        if (s === 'a') continue;
        break;
      }`)
    const result = compile({ entry, javaScriptSourceType: 'script' })
    assert.ok(result.ok, JSON.stringify(result.diagnostics))
    assert.equal(result.code.includes('ts_runtime_loopTable("lookup"'), !effect)
  }
})

test('EE14 function text preserves parser repairs without leading trivia', async t => {
  const { compile } = await import('../dist/index.js')
  const { writeFileSync } = await import('node:fs')
  const entry = workspace(t) + '/source.js'
  for (const [goal, prefix, body] of [
    ['script', '<!-- outside\n', '<!-- inside\r\n--> close\r\nreturn 1'],
    ['module', 'export default ', 'class C { g\\u0065t\n x = 1 }'],
    ['script', '', '// ordinary\nreturn 1'],
  ]) {
    const fn = 'function probe(){\n' + body + '\n}'
    writeFileSync(entry, prefix + fn + '\nprobe.toString()')
    const result = compile({ entry, javaScriptSourceType: goal })
    assert.ok(result.ok, JSON.stringify(result.diagnostics))
    const expected = fn.replaceAll('\r', '`r').replaceAll('\n', '`n')
    assert.ok(result.code.includes('"' + expected + '"'), expected)
  }
  writeFileSync(entry, 'Function("return function nested(){\\n<!-- inside\\nreturn 1\\n}")().toString()')
  const nested = compile({ entry, javaScriptSourceType: 'script' })
  assert.ok(nested.ok, JSON.stringify(nested.diagnostics))
  assert.ok(nested.code.includes('"function nested(){`n<!-- inside`nreturn 1`n}"'))
})

test('static constructor spellings retain ordinary method semantics in both JS goals', async t => {
  const { compile } = await import('../dist/index.js')
  const { writeFileSync } = await import('node:fs')
  const entry = workspace(t) + '/entry.js'
  const names = ['constructor', String.raw`constr\u0075ctor`, '"constructor"', String.raw`'constr\u0075ctor'`, '["constructor"]']
  for (const javaScriptSourceType of ['script', 'module']) {
    for (const name of names) {
      const source = 'class C { static ' + name + '() { return 42 } constructor() {} }'
      assert.equal(Function(source + ';return C.constructor()')(), 42)
      writeFileSync(entry, source)
      const result = compile({ entry, javaScriptSourceType })
      assert.ok(result.ok, JSON.stringify(result.diagnostics))
      assert.match(result.code, /return 42\.0/)
    }
  }
})

test('JS constructor names preserve instance, generator and accessor roles', async t => {
  const { compile } = await import('../dist/index.js')
  const { writeFileSync } = await import('node:fs')
  const entry = workspace(t) + '/roles.js'
  const escaped = String.raw`constr\u0075ctor`
  const source = [
    'class C { ' + escaped + '() { this.x = 1 } static *constructor() { yield 42 } }',
    'class D { static get constructor() { return 7 } static set constructor(v) {} }',
    'class E { static *' + escaped + '() { yield 3 } }',
  ].join('\n')
  assert.deepEqual(Function(source + ';return [new C().x, C.constructor().next().value, D.constructor, E.constructor().next().value]')(), [1, 42, 7, 3])
  for (const javaScriptSourceType of ['script', 'module']) {
    writeFileSync(entry, source)
    const result = compile({ entry, javaScriptSourceType })
    assert.ok(result.ok, JSON.stringify(result.diagnostics))
    assert.ok(result.code.includes('*constructor() { yield 42 }'))
    for (const member of ['*constructor() {}', 'get constructor() {}', 'constructor() {} constructor() {}']) {
      writeFileSync(entry, 'class Bad { ' + member + ' }')
      assert.equal(compile({ entry, javaScriptSourceType }).diagnostics[0].code, 'AHK1010')
    }
  }
  const typed = entry + '.ts'
  writeFileSync(typed, 'class C { ' + escaped + '() {} }')
  assert.equal(compile({ entry: typed }).diagnostics[0].code, 'TS1260')
})

test('EE15 grouping and class repairs compose without changing method source or error positions', async t => {
  const { compile } = await import('../dist/index.js')
  const { writeFileSync } = await import('node:fs')
  const entry = workspace(t) + '/mixed.js'
  const method = String.raw`constr\u0075ctor() { return 17 }`
  const cls = 'class C { static ' + method + ' }'
  for (const [goal, text] of [
    ['script', 'var x; for ([x="x" in {}] of [[]]) {}'],
    ['script', 'async function await() {}\nawait instanceof Function'],
    ['module', 'new import.meta()'],
  ]) {
    for (const source of [text + '\n' + cls, cls + '\n' + text]) {
      writeFileSync(entry, source + '\nC.constructor.toString()')
      const result = compile({ entry, javaScriptSourceType: goal })
      assert.ok(result.ok, JSON.stringify(result.diagnostics))
      assert.ok(result.code.includes(method))
    }
  }
  writeFileSync(entry, cls + '\nvar x; for ([x="x" in {}] of [[]]) {}\nwith ({}) { x }')
  const error = compile({ entry, javaScriptSourceType: 'script' }).diagnostics[0]
  assert.deepEqual([error.line, error.column], [3, 1])
})
