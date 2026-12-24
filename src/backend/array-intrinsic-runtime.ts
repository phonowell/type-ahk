export function arrayIntrinsic(keys?: ReadonlySet<string>) {
  return `ts_runtime_arrayIntrinsic() {
    return ts_runtime_installedPrototype("Array").ts_runtime_arrayConstructor
}

ts_runtime_installArrayConstructor(prototype) {
    arrayFunction := ts_runtime_IntrinsicFunction("Array", 1.0, ts_runtime_arrayCreate, ts_runtime_arrayCreate)
    prototype.ts_runtime_arrayConstructor := arrayFunction
    ts_runtime_intrinsicProperty(arrayFunction, "prototype", prototype, false, false)
    ts_runtime_intrinsicProperty(prototype, "constructor", arrayFunction)
${!keys || keys.has('from') ? `    ts_runtime_intrinsicProperty(arrayFunction, "from",
        ts_runtime_IntrinsicFunction("from", 1.0, ts_runtime_arrayFromReceiver, false, true), true, true)
` : ''}${!keys || keys.has('of') ? `    ts_runtime_intrinsicProperty(arrayFunction, "of",
        ts_runtime_IntrinsicFunction("of", 0.0, ts_runtime_arrayOf, false, true), true, true)
` : ''}${!keys || keys.has('isArray') ? `    ts_runtime_intrinsicProperty(arrayFunction, "isArray",
        ts_runtime_IntrinsicFunction("isArray", 1.0, ts_runtime_arrayIsArray), true, true)
` : ''}    speciesGetter := ts_runtime_IntrinsicFunction("get [Symbol.species]", 0.0, ts_runtime_arraySpecies, false, true)
    arrayFunction.ts_runtime_originalSpecies := speciesGetter
    arrayFunction.StoreDescriptor(ts_runtime_wellKnownSymbol("species"),
        Map("get", speciesGetter, "set", ts_runtime_undefined(), "enumerable", false, "configurable", true))
}

ts_runtime_arrayIsArray(value := unset, extra*) {
    while IsSet(value) && Type(value) == "ts_runtime_Proxy" {
        value := value.Target
        if !value
            throw TypeError("Proxy has been revoked")
    }
    return IsSet(value) && (value is Array || value == ts_runtime_builtInPrototype("Array"))
}

ts_runtime_arraySpecies(receiver, *) => receiver

ts_runtime_arraySpeciesConstructor(source, &fresh) {
    intrinsic := ts_runtime_arrayIntrinsic()
    constructor := ts_runtime_speciesConstructor(source, intrinsic)
    fresh := constructor == intrinsic
    return constructor
}

ts_runtime_arraySpeciesCreate(source, length, &fresh := false) {
    if ts_runtime_arrayIsArray(source) {
        constructor := ts_runtime_arraySpeciesConstructor(source, &fresh)
        return ts_runtime_construct(constructor, Float(length))
    }
    fresh := true
    return ts_runtime_arrayCreate(Float(length))
}

ts_runtime_arrayDefineElement(result, index, value) {
    if Type(result) == "Array" && !ObjHasOwnProp(result, "ts_runtime_arrayPropertyState") && index < 16777216 {
        if index >= result.Length
            result.Length := index + 1
        result[index + 1] := value
        return
    }
    ts_runtime_requireDescriptorTarget(result)
    ts_runtime_defineOwnDescriptor(result, String(index), ts_runtime_dataDescriptor(value))
}

ts_runtime_arrayOf(receiver, values*) {
    result := ts_runtime_arrayAllocate(receiver, Float(values.Length))
    for index, value in values
        ts_runtime_arrayDefineElement(result, index - 1, value)
    ts_runtime_dynamicWrite(result, "length", Float(values.Length))
    return result
}

ts_runtime_arrayAllocate(receiver, length := unset) {
    if !IsSet(length)
        return ts_runtime_isConstructor(receiver) ? ts_runtime_construct(receiver) : []
    return ts_runtime_isConstructor(receiver) ? ts_runtime_construct(receiver, length)
        : ts_runtime_arrayCreate(length)
}`
}

export const arrayIntrinsicRuntime = arrayIntrinsic()
