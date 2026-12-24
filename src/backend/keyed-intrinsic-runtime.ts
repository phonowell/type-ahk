import type { ReceiverDemand } from '../ahk.js'
import { keyedConstructors, mapResolvers } from '../keyed-collections.js'

const commonMethods = [
  ['has', 'Has', 1], ['delete', 'Delete', 1], ['clear', 'Clear', 0],
  ['values', 'Values', 0], ['entries', 'Entries', 0], ['forEach', 'ForEach', 1],
] as const
const mapMethods = [['get', 'Get', 1], ['set', 'Set', 2], ['keys', 'Keys', 0]] as const
const setMethods = [['add', 'Add', 1]] as const
const weakMethods = [['has', 'Has', 1], ['delete', 'Delete', 1]] as const

function installMethods(methods: readonly (readonly [string, string, number])[], indent = '    '): string {
  return methods.map(([key, implementation, length]) =>
    `${indent}ts_runtime_installKeyedMethod(prototype, native, "${key}", ts_runtime_keyed${implementation}, ${length}.0)`,
  ).join('\n')
}

function implementation(method: string, length: number, strong: boolean, weak: boolean) {
  const parameters = ['first', 'second'].slice(0, method === 'ForEach' ? 2 : length)
  const signature = parameters.map((parameter) => `, ${parameter} := unset`).join('')
  const args = parameters.map((parameter) => `${parameter} ?? ts_runtime_undefined()`).join(', ')
  const operands = args ? `receiver, ${args}` : 'receiver'
  const storage = method === 'Set' || method === 'Add' ? 'Store' : method
  const invoke = method === 'ForEach' ? `ts_runtime_KeyedCollection_ForEach(${operands})`
    : ['Keys', 'Values', 'Entries'].includes(method) ? `ts_runtime_KeyedIterator(receiver, "${method.toLowerCase()}")`
    : method === 'Get' ? `ts_runtime_JSMap_Get(${operands})`
    : method === 'Add' ? `ts_runtime_KeyedStorage_Store(${operands}, ${args}, true)`
    : `ts_runtime_KeyedStorage_${storage}(${operands})`
  const fallback = `ts_runtime_WeakCollection_${storage}(${operands}${method === 'Add' ? ', true' : ''})`
  const weakCall = strong && weak ? `    if receiver is ts_runtime_WeakCollection
        return ${fallback}
` : ''
  return `ts_runtime_keyed${method}(native, receiver${signature}, *) {
    ts_runtime_requireCollection(native, receiver)
${weakCall}    return ${strong ? invoke : fallback}
}`
}

// Resolve before evaluating arguments. Only the unbound implementation is
// cached. Every call rechecks the live JS property and receiver.
export const mapCallsRuntime = Object.fromEntries(mapResolvers.map(({ key, method, helper }) =>
  [helper, `ts_runtime_${helper}(receiver, probe := false) {
    static keys := ts_runtime_classStringKeys()
    if Type(receiver) == "ts_runtime_JSMap" && !ObjHasOwnProp(receiver, "ts_runtime_prototypeOverride") {
        static prototype := ts_runtime_keyedIntrinsic("Map")["prototype"]
        static original := ts_runtime_JSMap.Original_${key}
        static implementation := ${method}
        member := keys.Get("${key}", "")
        if (member == "" || !HasProp(receiver, member)) && prototype.Get("${key}", 0) == original
            return implementation
    }
    return probe ? false : ts_runtime_dynamicInvoke.Bind(ts_runtime_dynamicRead(receiver, "${key}"))
}`])) as Record<typeof mapResolvers[number]['helper'], string>

export function keyedIntrinsic(keys?: ReadonlySet<string>, demand?: ReceiverDemand) {
  const labels = [...keyedConstructors].filter(label => demand?.constructors.has(label))
  if (!labels.length) labels.push(...keyedConstructors)
  const wants = (label: string, key: string) => labels.includes(label) &&
    (!keys || demand?.dynamic.has(label) || (demand?.byFamily.get(label) ?? keys).has(key) || key === 'set' || key === 'add')
  const strong = (key: string) => wants('Map', key) || wants('Set', key)
  const weak = (key: string) => wants('WeakMap', key) || wants('WeakSet', key)
  function paired(methods: typeof commonMethods | typeof weakMethods, prefix: '' | 'Weak') {
    const indent = prefix ? '        ' : '    '
    const pair = labels.filter(label => label.startsWith('Weak') === Boolean(prefix))
    return methods.flatMap(method => {
      const [key] = method
      const selected = pair.filter(label => wants(label, key) ||
        label === 'Set' && key === 'values' || label === 'Map' && key === 'entries')
      if (!selected.length) return []
      if (selected.length === pair.length) return [installMethods([method], indent)]
      return [`${indent}if label == "${selected[0]}"`, installMethods([method], indent + '    ')]
    }).join('\n')
  }
  const map = mapMethods.filter(([key]) => wants('Map', key))
  const implementations = [...commonMethods, ...mapMethods, ...setMethods].map(([key, method, length]) => {
    const maps = key === 'get' || key === 'set'
    const sets = key === 'add'
    const shared = key === 'has' || key === 'delete'
    const normal = maps ? wants('Map', key) : sets ? wants('Set', key) : !shared || strong(key)
    const weakCall = maps ? wants('WeakMap', key) : sets ? wants('WeakSet', key) : shared && weak(key)
    return implementation(method, length, normal || !weakCall, weakCall)
  }).join('\n\n')
  const constructors = labels.map(label => `"${label}", ts_runtime_JS${label}`).join(', ')
  const weakMap = mapMethods.filter(([key]) => key !== 'keys' && wants('WeakMap', key))
  const fastPaths = mapResolvers.filter(({ key }) => !wants('Map', key)).map(({ helper, key }) =>
    `ts_runtime_${helper}(receiver, probe := false) {
    return probe ? false : ts_runtime_dynamicInvoke.Bind(ts_runtime_dynamicRead(receiver, "${key}"))
}`).join('\n\n')
  return `ts_runtime_keyedIntrinsic(label) => ts_runtime_installedPrototype(label).ts_runtime_originalConstructor

ts_runtime_installCollections() {
    for label, native in Map(${constructors})
        ts_runtime_installCollection(label, native)
}

ts_runtime_installCollection(label, native) {
    constructor := ts_runtime_IntrinsicFunction(label, 0.0, ts_runtime_keyedRequiresNew, native)
    constructor.NativeClass := native
    prototype := ts_runtime_builtInPrototype(label)
    prototype.ts_runtime_originalConstructor := constructor
    ts_runtime_intrinsicProperty(constructor, "prototype", prototype, false, false)
    ts_runtime_intrinsicProperty(prototype, "constructor", constructor)
    ts_runtime_intrinsicProperty(prototype, ts_runtime_wellKnownSymbol("toStringTag"), label, false, true)
${labels.some(label => label === 'WeakMap' || label === 'WeakSet') ? `    if label == "WeakMap" || label == "WeakSet" {
${paired(weakMethods, 'Weak')}
${labels.includes('WeakMap') ? `        if label == "WeakMap" {
${installMethods(weakMap, '            ')}
        }` : ''}
${labels.includes('WeakSet') ? `        if label == "WeakSet" {
${installMethods(setMethods, '            ')}
        }` : ''}
        return
    }` : ''}
${labels.some(label => label === 'Map' || label === 'Set') ? `    isMap := label == "Map"
    size := ts_runtime_IntrinsicFunction("get size", 0.0, ts_runtime_keyedSize.Bind(native), false, true)
    prototype.StoreDescriptor("size", Map("get", size, "set", ts_runtime_undefined(), "enumerable", false, "configurable", true))
    species := ts_runtime_IntrinsicFunction("get [Symbol.species]", 0.0, ts_runtime_keyedSpecies, false, true)
    constructor.StoreDescriptor(ts_runtime_wellKnownSymbol("species"),
        Map("get", species, "set", ts_runtime_undefined(), "enumerable", false, "configurable", true))
${paired(commonMethods, '')}
${labels.includes('Map') ? `    if isMap {
        ts_runtime_JSMap.Original_size := size
${installMethods(map, '        ')}
${mapResolvers.filter(({ key }) => wants('Map', key)).map(({ key }) => `        ts_runtime_JSMap.Original_${key} := prototype["${key}"]`).join('\n')}
${wants('Map', 'groupBy') ? `        groupBy := ts_runtime_IntrinsicFunction("groupBy", 2.0, ts_runtime_mapGroupBy)
        ts_runtime_intrinsicProperty(constructor, "groupBy", groupBy)` : ''}
    }` : ''}
${labels.includes('Set') ? `    if !isMap {
${installMethods(setMethods, '        ')}
        ts_runtime_intrinsicProperty(prototype, "keys", prototype["values"])
    }` : ''}
    ts_runtime_intrinsicProperty(prototype, ts_runtime_wellKnownSymbol("iterator"), prototype[isMap ? "entries" : "values"])` : ''}
}

ts_runtime_installKeyedMethod(prototype, native, key, implementation, length) {
    value := ts_runtime_IntrinsicFunction(key, length, implementation.Bind(native), false, true)
    ts_runtime_intrinsicProperty(prototype, key, value)
}

ts_runtime_keyedRequiresNew(*) {
    throw TypeError("Collection constructor requires new")
}

ts_runtime_keyedSpecies(receiver, *) => receiver

ts_runtime_requireCollection(native, receiver) {
    if !(receiver is native)
        throw TypeError("Incompatible collection receiver")
}

ts_runtime_keyedSize(native, receiver, *) {
    ts_runtime_requireCollection(native, receiver)
    return receiver.Size
}

${implementations}

${fastPaths}`
}

export const keyedIntrinsicRuntime = keyedIntrinsic()
