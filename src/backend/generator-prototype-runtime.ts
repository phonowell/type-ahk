export const generatorPrototypeRuntime = `ts_runtime_generatorPrototype(kind) {
    static prototypes := Map()
    if !prototypes.Has(kind) {
        prototype := ts_runtime_builtInPrototype(kind)
        native := kind == "Generator" ? ts_runtime_Generator : ts_runtime_AsyncGenerator
        for key, operation in Map("next", "Next", "return", "Close", "throw", "Raise") {
            callback := ts_runtime_generatorMethod.Bind(native, operation)
            ts_runtime_intrinsicProperty(prototype, key, ts_runtime_IntrinsicFunction(key, 1.0, callback, false, true), true, true)
        }
        prototype.PrototypeLink := ts_runtime_iteratorPrototype(kind == "Generator" ? "Iterator" : "AsyncIterator")
        ts_runtime_intrinsicProperty(prototype, ts_runtime_wellKnownSymbol("toStringTag"), kind, false, true)
        prototypes[kind] := prototype
    }
    return prototypes[kind]
}

ts_runtime_generatorMethod(native, operation, receiver, value := unset, *) {
    if !(receiver is native) {
        error := TypeError("Incompatible generator receiver")
        if native == ts_runtime_AsyncGenerator
            return ts_runtime_promiseReject(error)
        throw error
    }
    return receiver.%operation%(value?)
}`
