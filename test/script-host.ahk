; Check all conflicts before creating any bindings.
ScriptHostDeclare(lexical, variables, functions) {
    object := ts_runtime_globalObject()
    cells := ts_runtime_scriptLexicals()
    for pair in lexical {
        key := pair[1]
        if cells.Has(key)
            throw ts_runtime_SyntaxError("Duplicate lexical binding " . key)
        ts_runtime_checkGlobalLexical(key)
    }
    for key in variables {
        if cells.Has(key)
            throw ts_runtime_SyntaxError("Conflicting variable " . key)
        if !object.HasOwnKey(key) && !object.Extensible
            throw TypeError("Cannot declare variable " . key)
    }
    for pair in functions {
        key := pair[1]
        if cells.Has(key)
            throw ts_runtime_SyntaxError("Conflicting function " . key)
        current := object.OwnDescriptor(key)
        if current ? (!current["configurable"] && (!current.Get("writable", false) || !current["enumerable"])) : !object.Extensible
            throw TypeError("Cannot declare function " . key)
    }
    for pair in lexical
        cells[pair[1]] := {Mutable: pair[2] != "const"}
    for pair in functions
        ts_runtime_scriptDeclare(pair[1], pair[2])
    for key in variables
        ts_runtime_scriptDeclare(key)
}

ScriptHostInitialize(key, value) {
    ts_runtime_scriptLexicals()[key].Value := value
}
