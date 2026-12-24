export const builtinClassRuntime = String.raw`ts_runtime_inheritedRegExpSpecies(receiver) {
    return ts_runtime_regexpIntrinsic().ReadProperty(ts_runtime_wellKnownSymbol("species"), receiver)
}

ts_runtime_builtinClass(kind, base, initializer, methods, fields) {
    static classes := Map()
    if classes.Has(kind)
        return classes[kind]
    adapter := ts_runtime_createClass(base)
    if kind == "Array"
        adapter.DefineProp("ts_runtime_staticArrayConstructor", {Value: true})
    if kind == "RegExp"
        adapter.DefineProp("ts_runtime_symbol_species", {Get: ts_runtime_inheritedRegExpSpecies})
    prototype := adapter.Prototype
    prototype.DefineProp("ts_runtime_builtinPrototype", {Value: kind})
    if initializer
        ts_runtime_defineClassMethod(prototype, "__New", initializer)
    for target, implementation in methods {
        if IsObject(implementation) {
            ts_runtime_defineClassMethod(prototype, target, implementation)
        } else {
            descriptor := ts_runtime_classDescriptor(base.Prototype, implementation)
            prototype.DefineProp(target, descriptor)
        }
    }
    for target, property in fields {
        if property == "StringLength"
            descriptor := {Get: ts_runtime_builtinStringLength}
        else
            descriptor := {Get: ts_runtime_builtinField.Bind(property)}
        if property == "LastIndex"
            descriptor.Set := ts_runtime_builtinSetField.Bind(property)
        prototype.DefineProp(target, descriptor)
    }
    if kind == "Error" {
        errorFields := Map()
        for field in ["name", "message", "cause", "stack"]
            errorFields[field] := ts_runtime_classKey(field)
        prototype.DefineProp("ts_runtime_errorFields", {Value: errorFields})
        prototype.DefineProp(errorFields["name"], {Value: "Error"})
        prototype.DefineProp(errorFields["message"], {Value: ""})
    }
    classes[kind] := adapter
    return adapter
}

ts_runtime_builtinField(property, receiver) => receiver.%property%

ts_runtime_builtinSetField(property, receiver, value) => receiver.%property% := value

ts_runtime_builtinStringLength(receiver) => Float(StrLen(receiver.Value))

ts_runtime_superFunction(receiver, args*) {
    for arg in args {
        if Trim(ts_runtime_stringCoerce(arg)) != ""
            throw TypeError("Dynamic JavaScript function source is not supported")
    }
    receiver.DefineProp("Call", {Call: ts_runtime_emptyFunctionBody})
}

ts_runtime_emptyFunctionBody(receiver, args*) => ts_runtime_undefined()

ts_runtime_builtinFunctionInstance(value) => IsObject(value) && HasMethod(value, "Call")

ts_runtime_superBoolean(receiver, value := unset, extra*) {
    receiver.Value := IsSet(value) && ts_runtime_truthy(value)
}

ts_runtime_superNumber(receiver, value := unset, extra*) {
    receiver.DefineProp("ts_runtime_numberData", {Value: ts_runtime_numberConvert(value?)})
}

ts_runtime_boxValue(receiver, *) => receiver.Value

ts_runtime_boxString(receiver, *) => ts_runtime_toString(receiver.Value)

`

export const builtinArrayClassRuntime = String.raw`ts_runtime_superArray(receiver, args*) {
    array := ts_runtime_arrayCreate(args*)
    ts_runtime_arrayStorageLength(receiver, ts_runtime_arraySize(array))
    Loop array.Length {
        if array.Has(A_Index)
            receiver[A_Index] := array[A_Index]
    }
}

ts_runtime_builtinArrayPush(receiver, args*) {
    receiver.Push(args*)
    return Float(receiver.Length)
}

ts_runtime_builtinArrayPop(receiver, *) {
    if !receiver.Length
        return ts_runtime_undefined()
    last := ts_runtime_arrayAt(receiver, receiver.Length - 1)
    receiver.Length -= 1
    return last
}`

export const builtinRegExpClassRuntime = String.raw`ts_runtime_superRegExp(receiver, pattern := unset, flags := unset, extra*) {
    ts_runtime_RegExpData_CopyPattern(receiver, ts_runtime_regexpConstruct(pattern?, flags?))
    receiver.IndexValue := 0.0
}

ts_runtime_builtinRegExpString(receiver, *) {
    return "/" . receiver.Source . "/" . receiver.Flags
}`

export const builtinErrorClassRuntime = String.raw`ts_runtime_superError(receiver, message := unset, options := unset, extra*) {
    if IsSet(message) && message != ts_runtime_undefined()
        ts_runtime_classStoreDescriptor(receiver, ts_runtime_classKey("message"), ts_runtime_dataDescriptor(ts_runtime_stringCoerce(message), true, false))
    if IsSet(options) && options is Map && options.Has("cause")
        ts_runtime_classStoreDescriptor(receiver, ts_runtime_classKey("cause"), ts_runtime_dataDescriptor(options["cause"], true, false))
}

ts_runtime_builtinErrorString(receiver, *) {
    name := ts_runtime_classRead(receiver, ts_runtime_classKey("name"))
    message := ts_runtime_classRead(receiver, ts_runtime_classKey("message"))
    name := name == ts_runtime_undefined() ? "Error" : ts_runtime_stringCoerce(name)
    message := message == ts_runtime_undefined() ? "" : ts_runtime_stringCoerce(message)
    return name == "" ? message : message == "" ? name : name . ": " . message
}`
