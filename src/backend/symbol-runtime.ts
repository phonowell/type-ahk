export const symbolRuntime = `class ts_runtime_SymbolValue {
    __New(description, member := unset) {
        static next := 0
        this.Description := description
        this.Registered := false
        this.Member := IsSet(member) ? member : "ts_symbol_value_" . ++next
    }
}

ts_runtime_symbol(description := unset, extra*) {
    return ts_runtime_SymbolValue(IsSet(description) && description != ts_runtime_undefined()
        ? ts_runtime_stringCoerce(description) : ts_runtime_undefined())
}

ts_runtime_wellKnownSymbol(kind) {
    static symbols := Map()
    if !symbols.Has(kind) {
        member := kind == "dispose" ? "ts_dispose" : kind == "asyncDispose" ? "ts_async_dispose"
            : "ts_runtime_symbol_" . kind
        symbols[kind] := ts_runtime_SymbolValue("Symbol." . kind, member)
    }
    return symbols[kind]
}`

export const symbolPropertiesRuntime = `ts_runtime_symbolProperties() {
    return ts_runtime_symbolIntrinsic()
}`

export const symbolRegistryRuntime = `ts_runtime_symbolRegistry(method, value := unset, extra*) {
    static symbols := Map(), keys := Map()
    if method == "for" {
        key := IsSet(value) ? ts_runtime_stringCoerce(value) : "undefined"
        if !symbols.Has(key) {
            symbol := ts_runtime_SymbolValue(key)
            symbol.Registered := true
            symbols[key] := symbol
            keys[symbol] := key
        }
        return symbols[key]
    }
    if !IsSet(value) || Type(value) != "ts_runtime_SymbolValue"
        throw TypeError("Symbol.keyFor requires a Symbol")
    return keys.Has(value) ? keys[value] : ts_runtime_undefined()
}`
