import { wellKnownSymbols } from '../symbol-intrinsics.js'

const names = wellKnownSymbols.map(name => `"${name}"`).join(', ')

export const symbolIntrinsicRuntime = `ts_runtime_symbolIntrinsic() => ts_runtime_installedPrototype("Symbol").ts_runtime_originalConstructor

ts_runtime_installSymbol() {
    constructor := ts_runtime_IntrinsicFunction("Symbol", 0.0, ts_runtime_symbol, ts_runtime_rejectPrimitiveConstruction)
    prototype := ts_runtime_builtInPrototype("Symbol")
    ts_runtime_intrinsicProperty(constructor, "prototype", prototype, false, false)
    ts_runtime_intrinsicProperty(prototype, "constructor", constructor)
    for key in [${names}]
        ts_runtime_intrinsicProperty(constructor, key, ts_runtime_wellKnownSymbol(key), false, false)
    for key in ["for", "keyFor"]
        ts_runtime_intrinsicProperty(constructor, key,
            ts_runtime_IntrinsicFunction(key, 1.0, ts_runtime_symbolRegistry.Bind(key)), true, true)
    ts_runtime_intrinsicProperty(prototype, "valueOf",
        ts_runtime_IntrinsicFunction("valueOf", 0.0, ts_runtime_symbolValueOf, false, true), true, true)
    ts_runtime_intrinsicProperty(prototype, "toString",
        ts_runtime_IntrinsicFunction("toString", 0.0, ts_runtime_symbolToString, false, true), true, true)
    ts_runtime_intrinsicProperty(prototype, ts_runtime_wellKnownSymbol("toPrimitive"),
        ts_runtime_IntrinsicFunction("[Symbol.toPrimitive]", 1.0, ts_runtime_symbolValueOf, false, true), false, true)
    ts_runtime_intrinsicProperty(prototype, ts_runtime_wellKnownSymbol("toStringTag"), "Symbol", false, true)
    getter := ts_runtime_IntrinsicFunction("get description", 0.0, ts_runtime_symbolDescription, false, true)
    prototype.StoreDescriptor("description", Map("get", getter, "set", ts_runtime_undefined(), "enumerable", false, "configurable", true))
    prototype.ts_runtime_originalConstructor := constructor
}

ts_runtime_symbolValueOf(receiver, *) {
    if Type(receiver) == "ts_runtime_PrimitiveBox"
        receiver := receiver.Value
    if Type(receiver) != "ts_runtime_SymbolValue"
        throw TypeError("Expected a Symbol receiver")
    return receiver
}

ts_runtime_symbolToString(receiver, *) => ts_runtime_stringConvert(ts_runtime_symbolValueOf(receiver))
ts_runtime_symbolDescription(receiver, *) => ts_runtime_symbolValueOf(receiver).Description`
