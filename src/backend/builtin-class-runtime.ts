export const builtinClassRuntime = String.raw`ts_runtime_builtinClass(kind, base, initializer, methods, fields) {
    static classes := Map()
    if classes.Has(kind)
        return classes[kind]
    adapter := ts_runtime_createClass(base)
    if kind == "Array"
        adapter.DefineProp("ts_runtime_staticArrayConstructor", {Value: true})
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
    receiver.Value := IsSet(value) ? ts_runtime_numberConvert(value) : Float(0)
}

ts_runtime_boxValue(receiver, *) => receiver.Value

ts_runtime_boxString(receiver, *) => ts_runtime_toString(receiver.Value)

ts_runtime_boxNumberString(receiver, radix := unset, extra*) {
    return ts_runtime_numberToString(receiver.Value, radix?)
}`

export const builtinArrayClassRuntime = String.raw`ts_runtime_superArray(receiver, args*) {
    array := ts_runtime_arrayCreate(args*)
    receiver.Length := array.Length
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
    if !IsSet(pattern) || pattern == ts_runtime_undefined() || Type(pattern) == "String" && pattern == "" {
        if IsSet(flags) && flags != ts_runtime_undefined() && flags != ""
            throw TypeError("Use a compiled RegExp literal to specify flags")
        init := ts_runtime_RegExp.Prototype.GetOwnPropDesc("__New").Call
        init.Call(receiver, "(?:)", "")
        return
    }
    if !(pattern is ts_runtime_RegExp)
        throw TypeError("Use a compiled RegExp literal as the pattern")
    if IsSet(flags) && flags != ts_runtime_undefined() && flags != pattern.Flags
        throw TypeError("Use a compiled RegExp literal with the requested flags")
    for member in ["Source", "Flags", "Global", "IgnoreCase", "Multiline", "DotAll", "Sticky",
        "Unicode", "UnicodeSets", "HasIndices", "Surrogate", "Pattern"]
        receiver.%member% := pattern.%member%
    receiver.IndexValue := 0.0
}

ts_runtime_builtinRegExpString(receiver, *) {
    return "/" . receiver.Source . "/" . receiver.Flags
}`

export const builtinErrorClassRuntime = String.raw`ts_runtime_superError(receiver, message := unset, options := unset, extra*) {
    if IsSet(message) && message != ts_runtime_undefined()
        ts_runtime_defineField(receiver, ts_runtime_classKey("message"), ts_runtime_stringCoerce(message))
    if IsSet(options) && options is Map && options.Has("cause")
        ts_runtime_defineField(receiver, ts_runtime_classKey("cause"), options["cause"])
}

ts_runtime_builtinErrorString(receiver, *) {
    name := ts_runtime_classRead(receiver, ts_runtime_classKey("name"))
    message := ts_runtime_classRead(receiver, ts_runtime_classKey("message"))
    name := name == ts_runtime_undefined() ? "Error" : ts_runtime_stringCoerce(name)
    message := message == ts_runtime_undefined() ? "" : ts_runtime_stringCoerce(message)
    return name == "" ? message : message == "" ? name : name . ": " . message
}`
