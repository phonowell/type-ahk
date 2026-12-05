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

const implementations = [...commonMethods, ...mapMethods, ...setMethods].map(([, method, length]) => {
  const parameters = ['first', 'second'].slice(0, method === 'ForEach' ? 2 : length)
  const signature = parameters.map((parameter) => `, ${parameter} := unset`).join('')
  const args = parameters.map((parameter) => `${parameter} ?? ts_runtime_undefined()`).join(', ')
  return `ts_runtime_keyed${method}(native, receiver${signature}, *) {
    if !(receiver is native)
        throw TypeError("Incompatible collection receiver")
    return receiver.${method}(${args})
}`
}).join('\n\n')

export const keyedIntrinsicRuntime = `ts_runtime_keyedIntrinsic(label) {
    static constructors := Map()
    if !constructors.Has(label)
        constructors[label] := ts_runtime_newKeyedIntrinsic(label)
    return constructors[label]
}

ts_runtime_newKeyedIntrinsic(label) {
    static classes := Map("Map", ts_runtime_JSMap, "Set", ts_runtime_JSSet,
        "WeakMap", ts_runtime_JSWeakMap, "WeakSet", ts_runtime_JSWeakSet)
    native := classes[label]
    constructor := ts_runtime_IntrinsicFunction(label, 0.0, ts_runtime_keyedRequiresNew, native)
    constructor.NativeClass := native
    prototype := ts_runtime_builtInPrototype(label)
    ts_runtime_intrinsicProperty(constructor, "prototype", prototype, false, false)
    ts_runtime_intrinsicProperty(prototype, "constructor", constructor, true, true)
    ts_runtime_intrinsicProperty(prototype, ts_runtime_wellKnownSymbol("toStringTag"), label, false, true)
    if label == "WeakMap" || label == "WeakSet" {
${installMethods(weakMethods, '        ')}
        if label == "WeakMap" {
${installMethods(mapMethods.slice(0, 2), '            ')}
        } else {
${installMethods(setMethods, '            ')}
        }
        return constructor
    }
    isMap := label == "Map"
    size := ts_runtime_IntrinsicFunction("get size", 0.0, ts_runtime_keyedSize.Bind(native), false, true)
    prototype.StoreDescriptor("size", Map("get", size, "set", ts_runtime_undefined(), "enumerable", false, "configurable", true))
    species := ts_runtime_IntrinsicFunction("get [Symbol.species]", 0.0, ts_runtime_keyedSpecies, false, true)
    constructor.StoreDescriptor(ts_runtime_wellKnownSymbol("species"),
        Map("get", species, "set", ts_runtime_undefined(), "enumerable", false, "configurable", true))
${installMethods(commonMethods)}
    if isMap {
${installMethods(mapMethods, '        ')}
        groupBy := ts_runtime_IntrinsicFunction("groupBy", 2.0, ts_runtime_mapGroupBy)
        ts_runtime_intrinsicProperty(constructor, "groupBy", groupBy, true, true)
    } else {
${installMethods(setMethods, '        ')}
        ts_runtime_intrinsicProperty(prototype, "keys", prototype["values"], true, true)
    }
    ts_runtime_intrinsicProperty(prototype, ts_runtime_wellKnownSymbol("iterator"), prototype[isMap ? "entries" : "values"], true, true)
    return constructor
}

ts_runtime_installKeyedMethod(prototype, native, key, implementation, length) {
    value := ts_runtime_IntrinsicFunction(key, length, implementation.Bind(native), false, true)
    ts_runtime_intrinsicProperty(prototype, key, value, true, true)
}

ts_runtime_keyedRequiresNew(*) {
    throw TypeError("Collection constructor requires new")
}

ts_runtime_keyedSpecies(receiver, *) => receiver

ts_runtime_keyedSize(native, receiver, *) {
    if !(receiver is native)
        throw TypeError("Incompatible collection receiver")
    return receiver.Size
}

${implementations}`
