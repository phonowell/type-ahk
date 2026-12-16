import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { compile } from '../dist/index.js'
import { installSourcePackages } from './package-fixtures.js'
import { exercise, exerciseLoops, exerciseRecords } from './fixtures/collections/scenario.ts'
import { controlFlow } from './fixtures/control-flow/scenario.ts'
import { memberUpdates } from './fixtures/member-updates/scenario.ts'
import { branches } from './fixtures/branches/scenario.ts'
import { nullish } from './fixtures/nullish/scenario.ts'
import { parameters } from './fixtures/parameters/scenario.ts'
import { patterns } from './fixtures/patterns/scenario.ts'
import { iterablePatterns } from './fixtures/iterable-patterns/scenario.ts'
import { iteratorResults } from './fixtures/iterator-results/scenario.ts'
import { thenables } from './fixtures/thenables/scenario.ts'
import { computedImport } from './fixtures/computed-import/scenario.ts'
import { runtimeClasses } from './fixtures/runtime-classes/scenario.ts'
import { privateMembers } from './fixtures/private-members/scenario.ts'
import { superWrites } from './fixtures/super-writes/scenario.ts'
import { lexicalSuper } from './fixtures/lexical-super/scenario.ts'
import { computedClassKeys } from './fixtures/computed-class-keys/scenario.ts'
import { suspendedClasses } from './fixtures/suspended-classes/scenario.ts'
import { dateOperations, sourceTextOperations, stringOperations, unicodeCaseOperations, valueOperators } from './fixtures/value-operators/scenario.ts'
import { asyncFlow } from './fixtures/async-flow/scenario.ts'
import { asyncLoops } from './fixtures/async-loop/scenario.ts'
import { asyncExceptions } from './fixtures/async-exception/scenario.ts'
import { asyncExpression, yieldExpression } from './fixtures/suspended-expression/scenario.ts'
import { asyncBranches, generatorBranches } from './fixtures/suspended-branches/scenario.ts'
import { asyncGenerators } from './fixtures/async-generator/scenario.ts'
import { result as moduleResult } from './fixtures/top-level-await/scenario.ts'
import { result as namespaceResult } from './fixtures/module-namespace/scenario.ts'
import { scenario as dynamicImportScenario } from './fixtures/dynamic-import/scenario.ts'
import { result as cyclicModuleResult } from './fixtures/cyclic-modules/scenario.ts'
import { loopClosures } from './fixtures/loop-closures/scenario.ts'
import { optionalMemberCalls } from './fixtures/optional-member-calls/scenario.ts'
import { iterationProtocols } from './fixtures/iterator-protocols/scenario.ts'
import { generators } from './fixtures/generators/scenario.ts'
import { generatorLoops } from './fixtures/generator-loop/scenario.ts'
import { generatorExceptions } from './fixtures/generator-exception/scenario.ts'
import { enumerateAsync, enumerateGenerator } from './fixtures/suspended-enumeration/scenario.ts'
import { suspendedIterator } from './fixtures/suspended-iterator/scenario.ts'
import { bindingsAndTags } from './fixtures/bindings-and-tags/scenario.ts'
import { objectMethods } from './fixtures/object-methods/scenario.ts'
import { sparseArrays } from './fixtures/sparse-arrays/scenario.ts'
import { typedArrayElements, typedArrayOperations } from './fixtures/typed-array-elements/scenario.ts'
import { resizableBuffers } from './fixtures/resizable-buffers/scenario.ts'
import { atomicWaits } from './fixtures/atomic-waits/scenario.ts'
import { atomicInteger } from './fixtures/atomic-integer/scenario.ts'
import { mathIntrinsics } from './fixtures/math-intrinsics/scenario.ts'
import { arrayIntrinsics } from './fixtures/array-intrinsics/scenario.ts'
import { errorIntrinsics } from './fixtures/error-intrinsics/scenario.ts'
import { objectIntrinsics } from './fixtures/object-intrinsics/scenario.ts'
import { typedArrayIntrinsics } from './fixtures/typed-array-intrinsics/scenario.ts'
import { functionPrototypeInvocation } from './fixtures/function-prototype-invocation/scenario.ts'
import { strictArguments } from './fixtures/strict-arguments/scenario.ts'
import { ownPropertyObservation } from './fixtures/own-property-observation/scenario.ts'
import { construction } from './fixtures/construction/scenario.ts'
import { scalarConstructors } from './fixtures/scalar-constructors/scenario.ts'
import { symbolIntrinsics } from './fixtures/symbol-intrinsics/scenario.ts'
import { objectStringPrototypes } from './fixtures/object-string-prototypes/scenario.ts'
import { unresolvedIdentifiers } from './fixtures/unresolved-identifiers/scenario.ts'
import { arrayDescriptors } from './fixtures/array-descriptors/scenario.ts'
import { arrayPropertyMethods } from './fixtures/array-property-methods/scenario.ts'
import { datePromiseIntrinsics } from './fixtures/date-promise-intrinsics/scenario.ts'
import { binaryIntrinsics } from './fixtures/binary-intrinsics/scenario.ts'
import { propertyEnumeration } from './fixtures/property-enumeration/scenario.ts'
import { globalMath } from './fixtures/global-math/scenario.ts'
import { uriOperations } from './fixtures/uri/scenario.ts'
import { recordIntegrity } from './fixtures/record-integrity/scenario.ts'
import { objectPromise } from './fixtures/object-promise/scenario.ts'
import { collectionText } from './fixtures/collection-text/scenario.ts'
import { runtimeData } from './fixtures/runtime-data/scenario.ts'
import { keyedCollections } from './fixtures/keyed-collections/scenario.ts'
import { weakCollections } from './fixtures/weak-collections/scenario.ts'
import { regex } from './fixtures/regex/scenario.ts'
import { unicodeRegex } from './fixtures/unicode-regex/scenario.ts'
import { abstractEquality } from './fixtures/abstract-equality/scenario.ts'
import { relationalComparison } from './fixtures/relational-comparison/scenario.ts'
import { numberSpecial } from './fixtures/number-special/scenario.ts'
import { arithmeticCoercion } from './fixtures/arithmetic-coercion/scenario.ts'
import { suspendedDestructuring } from './fixtures/suspended-destructuring/scenario.ts'
import { jsonImportAttributes } from './fixtures/json-import-attributes/scenario.ts'
import { projectDynamicImports } from './fixtures/project-dynamic-imports/scenario.ts'
import { objectPrototypes } from './fixtures/object-prototypes/scenario.ts'
import { propertyDescriptors } from './fixtures/property-descriptors/scenario.ts'
import { classMethodValues } from './fixtures/class-method-values/scenario.ts'
import { classPrototypes } from './fixtures/class-prototypes/scenario.ts'
import { builtInPrototypes } from './fixtures/built-in-prototypes/scenario.ts'
import { fixedPathAliases } from './fixtures/fixed-path-aliases/scenario.ts'
import { jsonNamespaceImports } from './fixtures/json-namespace-imports/scenario.ts'
import { classPrototypeMutation } from './fixtures/class-prototype-mutation/scenario.ts'
import { regexpBackreferences } from './fixtures/regexp-backreferences/scenario.ts'
import { regexpProtocols } from './fixtures/regexp-protocols/scenario.ts'
import { bigIntegers } from './fixtures/bigint/scenario.ts'
import { iteration } from './fixtures/iteration/scenario.ts'
import { internationalization } from './fixtures/intl/scenario.ts'
import { proxyOperations } from './fixtures/proxy/scenario.ts'
import { arraySearch } from './fixtures/array-search/scenario.ts'
import { byteArrays } from './fixtures/byte-arrays/scenario.ts'

import { nativeNumeric } from './fixtures/native-numeric/scenario.ts'

async function loadOracle(path) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  })
  return import('data:text/javascript;charset=utf-8,' + encodeURIComponent(outputText))
}

const { classes } = await loadOracle('./fixtures/classes/scenario.ts')
const { recordOperations } = await loadOracle('./fixtures/record-operations/scenario.ts')
const { default: declarations } = await loadOracle('./fixtures/declarations/scenario.ts')
const { disposal } = await loadOracle('./fixtures/disposal/scenario.ts')
const { asyncDisposal } = await loadOracle('./fixtures/async-disposal/scenario.ts')
const { loopResources } = await loadOracle('./fixtures/loop-resources/scenario.ts')
const standardDecoratorOutput = await runDecoratorOracle()

async function runDecoratorOracle() {
  const needsMetadata = Symbol.metadata === undefined
  if (needsMetadata) Object.defineProperty(Symbol, 'metadata', { value: Symbol('Symbol.metadata'), configurable: true })
  try {
    const { standardDecorators } = await loadOracle('./fixtures/standard-decorators/scenario.ts')
    return standardDecorators()
  } finally {
    if (needsMetadata) delete Symbol.metadata
  }
}

const interpreter = process.env.AHK_EXE
assert.ok(interpreter, 'Set AHK_EXE to the AutoHotkey v2 executable.')
const temp = mkdtempSync(join(tmpdir(), 'type-ahk-runtime-'))
const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url))
const runtimeFileBytes = Uint8Array.of(0x41, 0x48, 0x78, 0x56, 0x34, 0x12, 0x3f, 0xc0, 0, 0)
const header = new DataView(runtimeFileBytes.buffer)
const runtimeFileHeader = [header.getUint16(0), header.getUint32(2, true), header.getFloat32(6)].join('/')
writeFileSync(join(temp, 'runtime-data.bin'), runtimeFileBytes)

const cases = [
  ['native-numeric/main', nativeNumeric() + '\n'],
  ['modules/main', 'shared initialized\nloaded left\nloaded right\n'],
  ['closures', 'shadow\nclosures ok\n'],
  ['expressions', '中文 "hi" ` 😀\tÅ ; semicolon\r\nexpressions ok\n'],
  ['callbacks', 'callbacks ok\n'],
  ['callback-lifetime', 'callback identity ok\n'],
  ['native/main', '[editor][terminal]\n'],
  ['collections/main', exercise() + '\n' + exerciseRecords() + '\n' + exerciseLoops()],
  ['collections/bounds', 'true|true|5|false|end|negative|fraction'],
  ['array-property-methods/main', arrayPropertyMethods()],
  ['array-descriptors/main', arrayDescriptors()],
  ['unresolved-identifiers/main', unresolvedIdentifiers()],
  ['object-string-prototypes/main', objectStringPrototypes()],
  ['automation/main', 'native API ok\n'],
  ['composition/main', 'initialized once\nbefore after after\ntrue|true|true|true|entry|undefined\n'],
  ['function-values/main', 'arrow values ok\n'],
  ['control-flow/main', controlFlow()],
  ['member-updates/main', await memberUpdates()],
  ['branches/main', branches()],
  ['nullish/main', nullish(true) + '\n' + nullish(false)],
  ['parameters/main', parameters()],
  ['patterns/main', patterns()],
  ['iterable-patterns/main', iterablePatterns()],
  ['iterator-results/main', await iteratorResults()],
  ['thenables/main', await thenables()],
  ['computed-import/main', await computedImport()],
  ['dynamic-import/namespace-main', 'same'],
  ['runtime-classes/main', runtimeClasses()],
  ['private-members/main', privateMembers()],
  ['super-writes/main', superWrites()],
  ['lexical-super/main', await lexicalSuper()],
  ['computed-class-keys/main', computedClassKeys()],
  ['suspended-classes/main', await suspendedClasses()],
  ['classes/main', classes()],
  ['declarations/main', declarations() + '/ready/ready/updated'],
  ['value-operators/main', [
    valueOperators(true), valueOperators(false), stringOperations(true), stringOperations(false), dateOperations(),
    unicodeCaseOperations(), sourceTextOperations(),
  ].join('\n')],
  ['record-operations/main', recordOperations()],
  ['async-flow/main', await asyncFlow()],
  ['async-loop/main', await asyncLoops()],
  ['async-exception/main', await asyncExceptions()],
  ['suspended-expression/main', await asyncExpression() + '/' + yieldExpression()],
  ['suspended-branches/main', await asyncBranches() + '/' + generatorBranches()],
  ['async-generator/main', await asyncGenerators()],
  ['top-level-await/main', moduleResult],
  ['top-level-await/failure', /Module evaluation failed in reject\.ts: dependency rejected/, 1],
  ['module-namespace/main', namespaceResult],
  ['dynamic-import/main', await dynamicImportScenario()],
  ['cyclic-modules/main', await cyclicModuleResult()],
  ['loop-closures/main', await loopClosures()],
  ['loop-resources/main', await loopResources()],
  ['optional-member-calls/main', await optionalMemberCalls()],
  ['iterator-protocols/main', await iterationProtocols()],
  ['cyclic-modules/failure', /Module evaluation failed in failed-b\.ts: .*not been assigned/, 1],
  ['generators/main', generators()],
  ['generator-loop/main', generatorLoops()],
  ['generator-exception/main', generatorExceptions()],
  ['suspended-enumeration/main', enumerateGenerator() + '/' + await enumerateAsync()],
  ['suspended-iterator/main', await suspendedIterator()],
  ['bindings-and-tags/main', bindingsAndTags()],
  ['disposal/main', disposal()],
  ['async-disposal/main', await asyncDisposal()],
  ['object-methods/main', objectMethods()],
  ['sparse-arrays/main', sparseArrays()],
  ['typed-array-elements/main', typedArrayElements() + '\n' + typedArrayOperations()],
  ['resizable-buffers/main', resizableBuffers()],
  // Node.js 26 throws for byteLength and byteOffset on detached views; ECMAScript returns zero.
  ['dataview-metadata/main', '1,2,1,3|1,2,1,2|0,0,1,1|1,2,1,3|0,0'],
  ['atomic-waits/main', await atomicWaits()],
  ['atomic-integer/main', atomicInteger()],
  ['math-intrinsics/main', mathIntrinsics()],
  ['array-intrinsics/main', arrayIntrinsics()],
  ['error-intrinsics/main', await errorIntrinsics()],
  ['object-intrinsics/main', objectIntrinsics()],
  ['typed-array-intrinsics/main', typedArrayIntrinsics()],
  ['function-prototype-invocation/main', functionPrototypeInvocation()],
  ['strict-arguments/main', await strictArguments()],
  ['own-property-observation/main', ownPropertyObservation()],
  ['construction/main', construction()],
  ['scalar-constructors/main', scalarConstructors()],
  ['symbol-intrinsics/main', symbolIntrinsics()],
  ['binary-intrinsics/main', binaryIntrinsics()],
  ['date-promise-intrinsics/main', await datePromiseIntrinsics()],
  // Node 22 reads the stored Date time after argument conversion; Test262 and the runtime read it before.
  ['date-setter-order/main', Array.from({ length: 12 }, () => 'true:1:0').join('/')],
  ['property-enumeration/main', await propertyEnumeration()],
  ['global-math/main', globalMath()],
  ['script-globals/main', 'true/true/true/4/6/true/true/undefined/true'],
  ['uri/main', uriOperations()],
  ['record-integrity/main', recordIntegrity()],
  ['object-promise/main', await objectPromise()],
  ['collection-text/main', collectionText()],
  ['runtime-data/main', runtimeData() + '\n' + runtimeFileHeader],
  ['keyed-collections/main', keyedCollections()],
  ['weak-collections/main', weakCollections()],
  ['weak-references/main', 'true/true/true/true/true/true/true/true/collected'],
  ['regex/main', regex()],
  ['unicode-regex/main', unicodeRegex()],
  ['abstract-equality/main', abstractEquality()],
  ['relational-comparison/main', relationalComparison()],
  ['number-special/main', numberSpecial()],
  ['arithmetic-coercion/main', arithmeticCoercion()],
  ['suspended-destructuring/main', await suspendedDestructuring()],
  ['json-import-attributes/main', await jsonImportAttributes()],
  ['project-dynamic-imports/main', await projectDynamicImports()],
  ['standard-decorators/main', standardDecoratorOutput],
  // TypeScript 6.0.3 emits an invalid yield inside a synthetic static block for this input.
  ['suspended-decorator', 'pause decorator/7'],
  ['object-prototypes/main', objectPrototypes()],
  ['property-descriptors/main', propertyDescriptors()],
  ['class-prototypes/main', classPrototypes()],
  ['class-method-values/main', await classMethodValues()],
  ['built-in-prototypes/main', builtInPrototypes()],
  ['fixed-path-aliases/main', await fixedPathAliases()],
  ['json-namespace-imports/main', await jsonNamespaceImports()],
  ['class-prototype-mutation/main', classPrototypeMutation()],
  ['regexp-backreferences/main', regexpBackreferences()],
  ['regexp-protocols/main', regexpProtocols()],
  ['bigint/main', bigIntegers()],
  ['iteration/main', iteration()],
  ['intl/main', internationalization()],
  ['proxy/main', proxyOperations()],
  ['array-search/main', arraySearch()],
  ['byte-arrays/main', byteArrays()],
]
assert.equal(exercise(), 'first second third')
assert.equal(exerciseRecords(), 'notes/Workspace/terminal/right')
assert.equal(exerciseLoops(), 'begin [first] [last] [new]\t"quoted"\n')
assert.equal(controlFlow(), 'abcddefghi')

const reportErrors = `
#Warn All, StdOut
#Warn LocalSameAsGlobal, Off
OnError(type_ahk_test_report)
type_ahk_test_report(error, *) {
    FileAppend(error.Message . " at line " . error.Line . Chr(10), "**", "UTF-8-RAW")
    ExitApp(70)
}
`

const failures = []
try {
  for (const [name, expected, exitCode = 0] of cases) {
    const entry = fileURLToPath(new URL('./fixtures/' + name + '.ts', import.meta.url))
    let script
    if (name === 'native/main' || name === 'automation/main' || name === 'function-values/main') {
      const folder = name.split('/')[0]
      const project = join(temp, folder)
      cpSync(fileURLToPath(new URL('./fixtures/' + folder + '/', import.meta.url)), project, { recursive: true })
      mkdirSync(join(project, 'out'))
      script = join(project, 'out', 'script.ahk')
      const build = spawnSync(process.execPath, [cli, join(project, 'main.ts'), '-o', script], { encoding: 'utf8' })
      assert.equal(build.status, 0, build.stderr)
    } else {
      const result = compile({
        entry,
        nativeNumbers: name === 'native-numeric/main',
        ...(name === 'script-globals/main' && { javaScriptSourceType: 'script' }),
      })
      assert.equal(result.ok, true, JSON.stringify(result))
      script = join(temp, name.replace('/', '-') + '.ahk')
      writeFileSync(script, '\ufeff' + result.code, 'utf8')
    }

    const source = readFileSync(script, 'utf8').replace('#Requires AutoHotkey v2.0\n', '#Requires AutoHotkey v2.0\n' + reportErrors)
    writeFileSync(script, source, 'utf8')

    const run = spawnSync(interpreter, ['/ErrorStdOut=UTF-8', script], {
      encoding: 'utf8',
      cwd: temp,
      timeout: 10_000,
      windowsHide: true,
    })
    const output = (run.stdout ?? '').replace(/\r\n/g, '\n')
    try {
      assert.equal(run.status, exitCode, [run.error?.message, run.stdout, run.stderr].filter(Boolean).join('\n'))
      if (expected instanceof RegExp) {
        assert.equal(output, '')
        assert.match(run.stderr ?? '', expected)
      } else {
        assert.equal(output, expected.replace(/\r\n/g, '\n'))
      }
      console.log('PASS ' + name)
    } catch (error) {
      failures.push(name)
      console.error('FAIL ' + name, error.message)
    }
  }
  const numericEntry = fileURLToPath(new URL('./fixtures/native-numeric/main.ts', import.meta.url))
  const checkNumeric = (command, args, env = process.env) => {
    const result = spawnSync(command, args, { env, encoding: 'utf8', timeout: 10_000, windowsHide: true })
    assert.equal(result.status, 0, [result.error?.message, result.stdout, result.stderr].join('\n'))
    assert.equal(result.stdout.replace(/\r\n/g, '\n'), nativeNumeric() + '\n')
  }
  const numericScript = join(temp, 'numeric-profile.ahk')
  const numericBuild = spawnSync(process.execPath, [cli, numericEntry, '--native-numbers', '-o', numericScript], {
    encoding: 'utf8', timeout: 15_000, windowsHide: true,
  })
  assert.equal(numericBuild.status, 0, numericBuild.stderr)
  assert.match(readFileSync(numericScript, 'utf8'), /ts_runtime_nativeNumberView/)
  checkNumeric(interpreter, ['/ErrorStdOut=UTF-8', numericScript], { ...process.env, TYPE_AHK_DISABLE_NATIVE_NUMBERS: '1' })
  if (process.env.AHK2EXE) {
    const numericExe = join(temp, 'numeric-profile.exe')
    const packed = spawnSync(process.execPath, [cli, numericEntry, '--native-numbers', '--exe', '-o', numericExe], {
      encoding: 'utf8', timeout: 60_000, windowsHide: true,
    })
    assert.equal(packed.status, 0, packed.stderr)
    checkNumeric(numericExe, ['/ErrorStdOut=UTF-8'])
  }
  console.log('PASS native numeric CLI profile and interpreted fallback')

  const mappedProject = join(temp, 'locations')
  cpSync(fileURLToPath(new URL('./fixtures/locations/', import.meta.url)), mappedProject, { recursive: true })
  const mapped = join(mappedProject, 'mapped.ahk')
  const build = spawnSync(process.execPath, [cli, join(mappedProject, 'main.ts'), '--source-map', '-o', mapped], {
    encoding: 'utf8',
  })
  assert.equal(build.status, 0, build.stderr)
  const run = spawnSync(interpreter, ['/ErrorStdOut=UTF-8', mapped], { encoding: 'utf8', timeout: 10_000, windowsHide: true })
  assert.equal(run.status, 70, [run.error?.message, run.stderr].filter(Boolean).join('\n'))
  assert.match(run.stderr.trim(), /^\d+$/)
  const trace = spawnSync(process.execPath, [cli, '--locate', mapped, run.stderr.trim()], { encoding: 'utf8' })
  assert.equal(trace.status, 0, trace.stderr)
  assert.equal(trace.stdout.trim(), join(mappedProject, 'dependency.ts') + ':3:3')
  console.log('PASS runtime error maps to its TypeScript module')

  const packages = join(temp, 'installed-packages')
  const { entry, expected } = installSourcePackages(packages)
  const script = entry.replace(/\.ts$/, '.ahk')
  const buildPackage = (...args) => {
    const built = spawnSync(process.execPath, [cli, entry, ...args], { encoding: 'utf8' })
    assert.equal(built.status, 0, built.stderr)
  }
  const checkPackage = (command, args) => {
    const ran = spawnSync(command, args, {
      cwd: temp, encoding: 'utf8', timeout: 10_000, windowsHide: true,
    })
    assert.equal(ran.status, 0, [ran.error?.message, ran.stderr, ran.stdout].filter(Boolean).join('\n'))
    assert.equal(ran.stdout.replace(/\r\n/g, '\n'), expected)
  }
  buildPackage()
  checkPackage(interpreter, ['/ErrorStdOut=UTF-8', script])
  console.log('PASS pnpm-installed package and transitive native dependency')
  if (process.env.AHK2EXE) {
    const exe = join(temp, 'portable package.exe')
    buildPackage('--exe', '-o', exe)
    rmSync(packages, { recursive: true, force: true })
    checkPackage(exe, [])
    console.log('PASS standalone EXE from pnpm-installed package')
  }
} finally {
  rmSync(temp, { recursive: true, force: true })
}

assert.deepEqual(failures, [], 'Windows runtime cases failed')
