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

const installMethods = methods.map(([key, arity, implementation, variadic]) =>
  `    ts_runtime_intrinsicProperty(constructor, "${key}", ts_runtime_IntrinsicFunction("${key}", ${arity}.0,
        ${variadic ? implementation : `ts_runtime_objectFixedArity.Bind(${implementation}, ${arity})`}), true, true)`).join('\n')

export const objectIntrinsicRuntime = `ts_runtime_objectIntrinsic() {
    return ts_runtime_objectPrototype().ts_runtime_objectConstructor
}

ts_runtime_newObjectIntrinsic(prototype) {
    constructor := ts_runtime_IntrinsicFunction("Object", 1.0, ts_runtime_objectConvert, ts_runtime_objectConvert)
    constructor.DefineProp("ts_runtime_objectConstructor", {Value: true})
    ts_runtime_intrinsicProperty(constructor, "prototype", prototype, false, false)
    ts_runtime_intrinsicProperty(prototype, "constructor", constructor, true, true)
${installMethods}
    return constructor
}

ts_runtime_objectFixedArity(implementation, arity, args*) {
    values := []
    Loop arity
        values.Push(args.Has(A_Index) ? args[A_Index] : ts_runtime_undefined())
    return implementation.Call(values*)
}`
