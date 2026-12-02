export const symbolRuntime = `class ts_runtime_SymbolValue {
    __New(description, member := unset) {
        static next := 0
        this.Description := description
        this.Member := IsSet(member) ? member : "ts_symbol_value_" . ++next
    }
}

ts_runtime_symbol(description := unset) {
    return ts_runtime_SymbolValue(IsSet(description) && description != ts_runtime_undefined()
        ? ts_runtime_toString(description) : ts_runtime_undefined())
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
