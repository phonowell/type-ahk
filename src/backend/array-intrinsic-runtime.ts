export const arrayIntrinsicRuntime = `ts_runtime_arrayIntrinsic() {
    static instance := ts_runtime_newArrayIntrinsic()
    return instance
}

ts_runtime_newArrayIntrinsic() {
    arrayFunction := ts_runtime_IntrinsicFunction("Array", 1.0, ts_runtime_arrayCreate, ts_runtime_arrayCreate)
    prototype := ts_runtime_builtInPrototype("Array")
    ts_runtime_intrinsicProperty(arrayFunction, "prototype", prototype, false, false)
    ts_runtime_intrinsicProperty(prototype, "constructor", arrayFunction, true, true)
    ts_runtime_intrinsicProperty(arrayFunction, "from",
        ts_runtime_IntrinsicFunction("from", 1.0, ts_runtime_arrayFrom), true, true)
    ts_runtime_intrinsicProperty(arrayFunction, "of",
        ts_runtime_IntrinsicFunction("of", 0.0, Array), true, true)
    ts_runtime_intrinsicProperty(arrayFunction, "isArray",
        ts_runtime_IntrinsicFunction("isArray", 1.0, ts_runtime_arrayIsArray), true, true)
    speciesGetter := ts_runtime_IntrinsicFunction("get [Symbol.species]", 0.0, ts_runtime_arraySpecies, false, true)
    arrayFunction.StoreDescriptor(ts_runtime_wellKnownSymbol("species"),
        Map("get", speciesGetter, "set", ts_runtime_undefined(), "enumerable", false, "configurable", true))
    return arrayFunction
}

ts_runtime_arrayIsArray(value := unset, extra*) {
    return IsSet(value) && (value is Array || value == ts_runtime_builtInPrototype("Array"))
}

ts_runtime_arraySpecies(receiver, *) => receiver`
