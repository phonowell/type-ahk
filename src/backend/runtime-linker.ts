import { objectPrototypeMethods } from './object-prototype-methods.js'
import { internalMethods, memberReferences } from './member-demand.js'
import { descriptorHandlers } from './descriptor-runtime.js'
import { dynamicDeleteHandlers } from './dynamic-runtime.js'
import { reflectHandlers } from './reflect-runtime.js'
import { binaryIntrinsic } from './binary-intrinsic-runtime.js'
import { typedOperations } from './typed-array-operations-runtime.js'
import { keyedIntrinsic } from './keyed-intrinsic-runtime.js'
import { typedArrayIntrinsic } from './typed-array-intrinsic-runtime.js'
import { regexpPrototype } from './regexp-prototype-runtime.js'
import { functionPrototype } from './function-prototype-runtime.js'
import { arrayIntrinsic } from './array-intrinsic-runtime.js'
import { bigintIntrinsic } from './bigint-intrinsic-runtime.js'
import { stringPrototype } from './string-prototype-runtime.js'
import { dateIntrinsic } from './date-intrinsic-runtime.js'
import { objectStatics } from './object-intrinsic-runtime.js'
import { intlObject } from './intl-object-runtime.js'
import { reachable, type RuntimeNode } from './runtime-graph.js'
import { hostOperators } from './primitive-runtime.js'
import { definitions as templates } from './runtime.js'
import { functionMetadata } from './function-source-runtime.js'
import { arrayPrototype } from './array-prototype-runtime.js'
import { protocolDemand, protocols } from './intrinsic-protocols.js'
import type { CollectionPlan, RuntimeFunction, Script } from '../ahk.js'
import { collectionDispatch, collectionLeaves } from './collection-leaves.js'

// Only template body comments are internal. Preserve module notices and all
// user source, including opaque includes and quoted semicolons.
export function renderHelper(text: string) {
  return text.replace(/^ +;[^\n]*\n/gm, '').replace(/^(?:    )+/gm, spaces => '\t'.repeat(spaces.length / 4))
}

interface Unit { symbol: string; text: string; uses: string[]; prefix?: string }

// Templates emit top-level declarations in column zero. AHK identifiers
// in expressions (including function values and class tests) create edges.
// Literal data, comments and property names do not resolve global symbols.
export function symbols(text: string): string[] {
  const refs = new Set<string>()
  const tokens = /"(?:`[^\n]|[^"`\n])*"|'(?:`[^\n]|[^'`\n])*'|(?:^|\s);[^\n]*|(?<!\.)\b(ts_runtime_\w+)/gim
  for (const match of text.matchAll(tokens)) if (match[1]) refs.add(match[1].toLowerCase())
  return [...refs]
}

const cache = new Map<string, Unit[]>()
export function units(text: string): Unit[] {
  const saved = cache.get(text)
  if (saved) return saved
  const headers = [...text.matchAll(/^(?:class )?(ts_runtime_\w+)(?=\([^()\n]*\) (?:=>|\{)| extends | \{)/gm)]
  // An executable top-level line cannot be attached to a removable declaration.
  if (headers.length !== text.match(/^[^\s};].*/gm)?.length) return [{ symbol: '', text, uses: [] }]
  const prefix = text.slice(0, headers[0]?.index)
  const result = headers.map((header, i) => {
    const part = text.slice(header.index, headers[i + 1]?.index).trimEnd()
    const symbol = header[1]!.toLowerCase()
    let dependencies: string[] | undefined
    return { symbol, text: part, prefix, get uses() {
      return dependencies ??= symbols(part).filter(ref => ref !== symbol)
    } }
  })
  if (!result.length) result.push({ symbol: '', text, uses: symbols(text), prefix })
  // Tables containing user class keys vary per compilation.
  if (!text.startsWith('ts_runtime_classKeys(') && cache.size < 512) cache.set(text, result)
  return result
}

export function linkRuntime(helpers: readonly string[], program: string, closed: CollectionPlan | false): string[] {
  const definitions = new Map<string, Unit>()
  for (const helper of helpers) {
    if (!helper) continue
    for (const unit of units(helper)) {
      if (!unit.symbol || definitions.has(unit.symbol)) return [...helpers]
      definitions.set(unit.symbol, unit)
    }
  }
  return assemble(definitions, symbols(program), closed)
}

const local = new Set<RuntimeFunction>(['localRange', 'localSlice', 'localPush', 'localSize', 'localGet'])
const catalogs = new Map<boolean, ReadonlyMap<string, Unit>>()

// All declarations are addressable, even across modules with no hand-written
// dependency edge. Only the chosen implementation of each symbol is visible.
function catalog(limited: boolean) {
  const saved = catalogs.get(limited)
  if (saved) return saved
  const index = new Map<string, Unit>()
  const source = limited ? { ...templates, ...protocols } : templates
  for (const key of Object.keys(source) as RuntimeFunction[]) {
    if (local.has(key) || !source[key]) continue
    for (const unit of units(source[key])) {
      if (!unit.symbol || index.has(unit.symbol)) return
      index.set(unit.symbol, unit)
    }
  }
  catalogs.set(limited, index)
  return index
}

export function linkProgram(script: Script, classKeys: string, program: string) {
  const runtime = script.runtime
  const roots = symbols(program)
  if (!roots.length && !script.opaqueRuntime) return []
  const closed = script.closedCollections ?? false
  const demand = closed ? undefined : protocolDemand(script, roots)
  const base = catalog(!!demand)
  if (!base) throw Error('Invalid runtime template catalog')
  const index = new Map(base)
  // Only an opaque AHK host can supply the exotic IsHTMLDDA object.
  if (script.opaqueRuntime) {
    for (const text of Object.values(hostOperators(true)))
      for (const unit of units(text)) index.set(unit.symbol, unit)
  }
  // The bridge imports a generated module and a DLL. Neither exists in
  // an AHK-only host, even when an opaque include needs public helpers.
  if (script.opaqueRuntime && !runtime.has('javascriptBridge')) {
    for (const unit of units(templates.javascriptBridge)) index.delete(unit.symbol)
  }
  for (const key of local) if (!script.opaqueRuntime && runtime.has(key)) {
    for (const unit of units(templates[key])) index.set(unit.symbol, unit)
  }
  // The protocol proof already excludes public tables. Otherwise specialize
  // the observable subsequence and leave the shared catalogue immutable.
  const keys = closed || script.opaqueRuntime || runtime.has('scriptGlobal') ? undefined : script.intrinsicKeys
  const receivers = script.receiverDemand
  const forFamily = (family: string) => receivers?.dynamic.has(family) ? undefined :
    receivers?.byFamily.get(family) ?? keys
  if (keys) {
    const typed = forFamily('TypedArray')
    const tables = [
      binaryIntrinsic(forFamily('Binary'), receivers?.constructors), keyedIntrinsic(keys, receivers),
      typedArrayIntrinsic(typed, receivers?.constructors), typedOperations(typed),
      regexpPrototype(forFamily('RegExp')), functionPrototype(keys), arrayIntrinsic(keys),
      bigintIntrinsic(!demand && keys.has('toLocaleString'), keys),
    ]
    for (const text of tables) {
      for (const unit of units(text)) index.set(unit.symbol, unit)
    }
  }
  if (!demand && keys) {
    const replacements = [arrayPrototype(forFamily('Array'), true), stringPrototype(forFamily('String')), objectStatics(keys)]
    if (!receivers?.dynamic.size) replacements.push(objectPrototypeMethods(keys))
    if (!keys.has('toLocaleString')) replacements.push(protocols.scalarIntrinsic)
    if (runtime.has('dateIntrinsic')) replacements.push(dateIntrinsic(forFamily('Date')))
    if (runtime.has('intlObject')) replacements.push(intlObject(keys, forFamily))
    for (const text of replacements) for (const unit of units(text)) index.set(unit.symbol, unit)
  }
  if (demand?.size) {
    for (const unit of units(arrayPrototype(demand))) index.set(unit.symbol, unit)
  }
  for (const unit of units(classKeys)) index.set(unit.symbol, unit)
  return assemble(index, script.opaqueRuntime ? [...index.keys()] : roots, closed, keys && !runtime.has('javascriptBridge') ? program : undefined)
}

// Data dependencies point downwards. The program separately roots the
// installers needed by live identities, including those used by installers.
export const installations = [
  ['ts_runtime_objectprototype', 'ts_runtime_installObjectPrototype'],
  ['ts_runtime_installedprototype', 'ts_runtime_installFunctionPrototype'],
  ['ts_runtime_installedprototype', 'ts_runtime_installArrayPrototype'],
  ['ts_runtime_builtinprototype', 'ts_runtime_installFunctionPrototype'],
  ['ts_runtime_builtinprototype', 'ts_runtime_installArrayPrototype'],
  ['ts_runtime_symbolintrinsic', 'ts_runtime_installSymbol'],
  ['ts_runtime_errorintrinsic', 'ts_runtime_installErrors'],
  ['ts_runtime_keyedintrinsic', 'ts_runtime_installCollections'],
  ['ts_runtime_stringintrinsic', 'ts_runtime_installString'],
  ['ts_runtime_regexpintrinsic', 'ts_runtime_installRegExp'],
  ['ts_runtime_regexp', 'ts_runtime_installRegExp'],
  ['ts_runtime_bigintintrinsic', 'ts_runtime_installBigInt'],
  ['ts_runtime_scalarintrinsic', 'ts_runtime_installScalars'],
  ['ts_runtime_promiseintrinsic', 'ts_runtime_installPromise'],
  ['ts_runtime_binaryintrinsic', 'ts_runtime_installBuffers'],
  ['ts_runtime_typedarrayintrinsic', 'ts_runtime_installTypedArrays'],
] as const

const installOrder = [...new Set(installations.map(([, name]) => name))]
// Only application demand can select an installation. Installer bodies
// consume already selected identities and cannot call back into planning.
// Full String methods construct RegExp. Typed arrays can allocate buffers.
// ArrayBuffer.isView only reads view brands, never constructs typed arrays.
const core = new Set([
  'ts_runtime_installObjectPrototype', 'ts_runtime_installFunctionPrototype',
  'ts_runtime_installArrayPrototype', 'ts_runtime_installSymbol', 'ts_runtime_installErrors',
  'ts_runtime_installString', 'ts_runtime_installBigInt', 'ts_runtime_installScalars',
])

export function startupPlan(nodes: ReadonlyMap<string, RuntimeNode>, requested: ReadonlySet<string>) {
  if (!requested.size) return []
  const stringMethods = nodes.get('ts_runtime_installstringprototype')?.uses.includes('ts_runtime_stringprototypemethod')
  const constructsRegExp = stringMethods && reachable(nodes, ['ts_runtime_stringprototypemethod']).has('ts_runtime_regexp')
  return installOrder.filter(name => nodes.has(name.toLowerCase()) && (
    core.has(name) || requested.has(name) ||
    (name === 'ts_runtime_installRegExp' && constructsRegExp) ||
    (name === 'ts_runtime_installBuffers' && requested.has('ts_runtime_installTypedArrays'))
  ))
}

export function installationRoots(nodes: ReadonlyMap<string, RuntimeNode>, roots: Iterable<string>) {
  const entry = [...roots]
  const direct = reachable(nodes, entry)
  const requested = new Set(installations.filter(([symbol]) => direct.has(symbol)).map(([, name]) => name))
  const startup = startupPlan(nodes, requested)
  const needed = startup.length ? reachable(nodes, [...entry, ...startup.map(name => name.toLowerCase())]) : direct
  return { needed, startup }
}

function assemble(definitions: Map<string, Unit>, roots: string[], closed: CollectionPlan | false, program?: string) {
  if (closed) {
    for (const unit of units(collectionLeaves)) definitions.set(unit.symbol, unit)
    const dispatch = collectionDispatch(closed)
    if (dispatch) for (const unit of units(dispatch)) definitions.set(unit.symbol, unit)
  }
  // A function whose prototype is unobservable only needs name, length
  // and source. Do not let the constructor's own record demand reflection.
  const source = definitions.get('ts_runtime_functionsource')
  if (!closed && source?.uses.includes('ts_runtime_recordmap')) {
    const metadata = units(functionMetadata)[0]!
    definitions.set(metadata.symbol, metadata)
    const direct = reachable(definitions, roots)
    if (direct.has('ts_runtime_sourceprototype') ||
        installations.some(([trigger]) => direct.has(trigger))) definitions.set(source.symbol, source)
  }
  let { needed, startup } = installationRoots(definitions, roots)
  // Property dispatch retains the base brand even when no concrete instance
  // can exist. Remove only the handlers guarded by that brand and relink.
  if (program !== undefined && !needed.has('ts_runtime_regexp') &&
      (needed.has('ts_runtime_regexpdata_defineproperty') || needed.has('ts_runtime_regexpdata_deleteproperty'))) {
    for (const template of [descriptorHandlers, dynamicDeleteHandlers, reflectHandlers]) {
      for (const unit of units(template(false))) {
        const current = definitions.get(unit.symbol)
        if (current?.uses.some(id => id === 'ts_runtime_regexpdata_defineproperty' || id === 'ts_runtime_regexpdata_deleteproperty'))
          definitions.set(unit.symbol, unit)
      }
    }
    const linked = installationRoots(definitions, roots)
    needed = linked.needed
    startup = linked.startup
  }
  if (program !== undefined) {
    // Relink after removing unused members, including any now unreachable
    // helpers. Never modify a shared template or its cached dependency list.
    for (;;) {
      const live = new Set<string>()
      memberReferences(program, live)
      const classes = []
      for (const id of needed.keys()) {
        const unit = definitions.get(id)
        if (!unit) continue
        memberReferences(unit.text, live)
        if (unit.text.startsWith('class ')) classes.push(unit)
      }
      let changed = false
      for (const unit of classes) {
        let text = unit.text
        for (const { key, body } of internalMethods(unit.symbol, text)) {
          if (!live.has(key)) text = text.replace(body + '\n', '')
        }
        if (text === unit.text) continue
        changed = true
        definitions.set(unit.symbol, { ...unit, text, uses: symbols(text).filter(id => id !== unit.symbol) })
      }
      if (!changed) break
      const linked = installationRoots(definitions, roots)
      needed = linked.needed
      startup = linked.startup
    }
  }
  const output: string[] = []
  const emitted = new Set<string>()
  for (const [id, unit] of definitions) {
    if (!needed.has(id)) continue
    if (unit.prefix && !emitted.has(unit.prefix)) {
      output.push(unit.prefix.trimEnd(), '')
      emitted.add(unit.prefix)
    }
    output.push(unit.text, '')
  }
  for (const name of startup) output.push(name + '()')
  return output
}
