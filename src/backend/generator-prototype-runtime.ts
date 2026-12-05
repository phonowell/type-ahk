export const generatorPrototypeRuntime = `ts_runtime_generatorPrototype(kind) {
    static prototypes := Map()
    if !prototypes.Has(kind) {
        prototype := ts_runtime_builtInPrototype(kind)
        native := kind == "Generator" ? ts_runtime_Generator : ts_runtime_AsyncGenerator
        for key, operation in Map("next", "Next", "return", "Close", "throw", "Raise") {
            callback := ts_runtime_generatorMethod.Bind(native, operation)
            ts_runtime_intrinsicProperty(prototype, key, ts_runtime_IntrinsicFunction(key, 1.0, callback, false, true), true, true)
        }
        symbol := kind == "Generator" ? "iterator" : "asyncIterator"
        method := ts_runtime_IntrinsicFunction("[Symbol." . symbol . "]", 0.0, ts_runtime_generatorIterator, false, true)
        ts_runtime_intrinsicProperty(prototype, ts_runtime_wellKnownSymbol(symbol), method, true, true)
        ts_runtime_intrinsicProperty(prototype, ts_runtime_wellKnownSymbol("toStringTag"), kind, false, true)
        prototypes[kind] := prototype
    }
    return prototypes[kind]
}

ts_runtime_generatorIterator(receiver, *) => receiver

ts_runtime_generatorMethod(native, operation, receiver, value := unset, *) {
    if !(receiver is native) {
        error := TypeError("Incompatible generator receiver")
        if native == ts_runtime_AsyncGenerator
            return ts_runtime_promiseReject(error)
        throw error
    }
    return receiver.%operation%(value?)
}`
