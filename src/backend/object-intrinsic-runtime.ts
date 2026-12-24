const methods = [
  ['assign', 2, 'ts_runtime_objectAssign', true],
  ['create', 2, 'ts_runtime_objectCreateWithDescriptors'],
  ['defineProperties', 2, 'ts_runtime_objectDefineProperties'],
  ['defineProperty', 3, 'ts_runtime_objectDefineProperty'],
  ['entries', 1, 'ts_runtime_objectEnumerable.Bind("entries")'],
  ['freeze', 1, 'ts_runtime_recordIntegrity.Bind("freeze")'],
  ['fromEntries', 1, 'ts_runtime_objectFromEntries'],
  ['getOwnPropertyDescriptor', 2, 'ts_runtime_objectGetOwnPropertyDescriptor'],
  ['getOwnPropertyDescriptors', 1, 'ts_runtime_objectGetOwnDescriptors'],
  ['getOwnPropertyNames', 1, 'ts_runtime_objectGetOwnNames'],
  ['getOwnPropertySymbols', 1, 'ts_runtime_objectGetOwnSymbols'],
  ['getPrototypeOf', 1, 'ts_runtime_objectGetPrototype'],
  ['groupBy', 2, 'ts_runtime_objectGroupBy'],
  ['hasOwn', 2, 'ts_runtime_objectHasOwn'],
  ['is', 2, 'ts_runtime_sameValue'],
  ['isExtensible', 1, 'ts_runtime_recordIntegrity.Bind("isExtensible")'],
  ['isFrozen', 1, 'ts_runtime_recordIntegrity.Bind("isFrozen")'],
  ['isSealed', 1, 'ts_runtime_recordIntegrity.Bind("isSealed")'],
  ['keys', 1, 'ts_runtime_objectEnumerable.Bind("keys")'],
  ['preventExtensions', 1, 'ts_runtime_recordIntegrity.Bind("preventExtensions")'],
  ['seal', 1, 'ts_runtime_recordIntegrity.Bind("seal")'],
  ['setPrototypeOf', 2, 'ts_runtime_objectSetPrototype'],
  ['values', 1, 'ts_runtime_objectEnumerable.Bind("values")'],
] as const

export function objectStatics(keys?: ReadonlySet<string>) {
  const selected = methods.filter(([key]) => !keys || keys.has(key))
  if (!selected.length) return objectConstructor('')
  return objectConstructor(`    for spec in [
${selected.map(([key, arity, implementation, variadic]) =>
  `        ["${key}", ${arity}, ${implementation}, ${!!variadic}]`).join(',\n')}
    ] {
        callback := spec[4] ? spec[3] : ts_runtime_objectFixedArity.Bind(spec[3], spec[2])
        method := ts_runtime_IntrinsicFunction(spec[1], spec[2] + 0.0, callback)
        ts_runtime_intrinsicProperty(constructor, spec[1], method)
    }`)
}

function objectConstructor(statics: string) {
  return `ts_runtime_objectIntrinsic() {
    return ts_runtime_objectPrototype().ts_runtime_objectConstructor
}

ts_runtime_newObjectIntrinsic(prototype) {
    constructor := ts_runtime_IntrinsicFunction("Object", 1.0, ts_runtime_objectConvert, ts_runtime_objectConvert)
    constructor.DefineProp("ts_runtime_objectConstructor", {Value: true})
    ts_runtime_intrinsicProperty(constructor, "prototype", prototype, false, false)
    ts_runtime_intrinsicProperty(prototype, "constructor", constructor)
${statics}
    return constructor
}

ts_runtime_objectFixedArity(implementation, arity, args*) {
    values := []
    Loop arity
        values.Push(args.Has(A_Index) ? args[A_Index] : ts_runtime_undefined())
    return implementation.Call(values*)
}`

}

export const objectIntrinsicRuntime = objectStatics()
export const objectProtocolRuntime = objectConstructor('')
