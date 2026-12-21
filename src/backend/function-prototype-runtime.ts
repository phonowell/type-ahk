export const functionPrototypeRuntime = `class ts_runtime_FunctionPrototype extends ts_runtime_RecordMap {
    Call(*) => ts_runtime_undefined()
}

ts_runtime_installFunctionPrototype(prototype) {
    ts_runtime_intrinsicProperty(prototype, "length", 0.0, false, true)
    ts_runtime_intrinsicProperty(prototype, "name", "", false, true)
    restricted := ts_runtime_throwTypeErrorIntrinsic()
    for key in ["arguments", "caller"]
        prototype.StoreDescriptor(key, Map("get", restricted, "set", restricted, "enumerable", false, "configurable", true))
    ts_runtime_intrinsicProperty(prototype, "call",
        ts_runtime_IntrinsicFunction("call", 1.0, ts_runtime_functionCall, false, true), true, true)
    prototype.ts_runtime_originalCall := prototype["call"]
    ts_runtime_intrinsicProperty(prototype, "apply",
        ts_runtime_IntrinsicFunction("apply", 2.0, ts_runtime_functionApply, false, true), true, true)
    ts_runtime_intrinsicProperty(prototype, "bind",
        ts_runtime_IntrinsicFunction("bind", 1.0, ts_runtime_functionBind, false, true), true, true)
    ts_runtime_intrinsicProperty(prototype, "toString",
        ts_runtime_IntrinsicFunction("toString", 0.0, ts_runtime_functionToString, false, true), true, true)
    ts_runtime_intrinsicProperty(prototype, ts_runtime_wellKnownSymbol("hasInstance"),
        ts_runtime_IntrinsicFunction("[Symbol.hasInstance]", 1.0, ts_runtime_ordinaryHasInstance, false, true), false, false)
    constructor := ts_runtime_IntrinsicFunction("Function", 1.0, ts_runtime_emptyFunctionConstructor, ts_runtime_emptyFunctionConstructor)
    ts_runtime_intrinsicProperty(constructor, "prototype", prototype, false, false)
    ts_runtime_intrinsicProperty(prototype, "constructor", constructor, true, true)
    prototype.ts_runtime_functionConstructor := constructor
}

ts_runtime_isFunctionCall(ctor, method) => ctor == ts_runtime_functionIntrinsic() && method == ts_runtime_builtInPrototype("Function").ts_runtime_originalCall

ts_runtime_functionIntrinsic() => ts_runtime_builtInPrototype("Function").ts_runtime_functionConstructor

ts_runtime_throwTypeErrorIntrinsic() {
    static callback := ts_runtime_createThrowTypeError()
    return callback
}

ts_runtime_createThrowTypeError() {
    callback := ts_runtime_IntrinsicFunction("", 0.0, ts_runtime_restrictedFunctionProperty)
    ts_runtime_intrinsicProperty(callback, "name", "", false, false)
    ts_runtime_intrinsicProperty(callback, "length", 0.0, false, false)
    callback.Extensible := false
    return callback
}

ts_runtime_restrictedFunctionProperty(*) {
    throw TypeError("This function property is inaccessible")
}

ts_runtime_emptyFunctionConstructor(args*) {
    return ts_runtime_emptyFunctionFromStrings(ts_runtime_functionArgumentStrings(args*))
}

ts_runtime_functionArgumentStrings(args*) {
    strings := []
    for argument in args
        strings.Push(ts_runtime_stringCoerce(argument))
    return strings
}

ts_runtime_matchFunctionArguments(actual, expected) {
    if actual.Length != expected.Length
        return false
    for index, value in expected {
        if !ts_runtime_strictEqual(actual[index], value)
            return false
    }
    return true
}

ts_runtime_checkFunctionHashbang(strings) {
    for argument in strings {
        if SubStr(LTrim(argument, " " . Chr(9) . Chr(10) . Chr(13)), 1, 2) == "#!"
            throw ts_runtime_SyntaxError("Hashbang is only valid at the start of a script")
    }
}

ts_runtime_emptyFunctionFromStrings(strings) {
    ts_runtime_checkFunctionHashbang(strings)
    parameters := strings.Length > 1 ? strings[1] : ""
    body := strings.Length ? strings[-1] : ""
    if strings.Length > 2 || Trim(parameters) != "" || Trim(body) != ""
        throw TypeError("Function source must be supplied as string literals")
    source := "function anonymous(" . parameters . Chr(10) . ") {" . Chr(10) . body . Chr(10) . "}"
    return ts_runtime_createFunctionObject(ts_runtime_emptyFunctionResult, 0.0, source)
}

ts_runtime_emptyFunctionResult(*) => ts_runtime_undefined()

ts_runtime_createFunctionObject(implementation, arity, source) {
    functionObject := ts_runtime_IntrinsicFunction("anonymous", arity, implementation, true, true)
    functionObject.DefineProp("ts_runtime_sourceConstructor", {Value: 2})
    functionObject.DefineProp("ts_runtime_sourceText", {Value: source})
    prototype := ts_runtime_RecordMap()
    ts_runtime_intrinsicProperty(prototype, "constructor", functionObject, true, true)
    ts_runtime_intrinsicProperty(functionObject, "prototype", prototype, true, false)
    return functionObject
}

ts_runtime_functionSyntax(message) {
    throw ts_runtime_SyntaxError(message)
}

ts_runtime_evalIntrinsic() {
    static method := ts_runtime_IntrinsicFunction("eval", 1.0, ts_runtime_evalValue)
    return method
}

ts_runtime_commentBreak(source, offset, tail, line) {
    if StrLen(source) != offset + tail + 1
        throw TypeError("Expected one comment code unit")
    if !line
        return false
    unit := NumGet(StrPtr(source), offset * 2, "UShort")
    return unit == 10 || unit == 13 || unit == 0x2028 || unit == 0x2029
}

ts_runtime_evalValue(value := unset, *) {
    if !IsSet(value)
        return ts_runtime_undefined()
    if Type(value) != "String"
        return value
    if value == ""
        return ts_runtime_undefined()
    throw TypeError("This eval source cannot be evaluated by the compiled runtime")
}

ts_runtime_functionCall(target, receiver := unset, args*) {
    return ts_runtime_dynamicInvoke(target, receiver ?? ts_runtime_undefined(), args*)
}

ts_runtime_functionApply(target, receiver := unset, source := unset, extra*) {
    if ts_runtime_typeOf(target) != "function"
        throw TypeError("Function.apply requires a callable target")
    arguments := !IsSet(source) || ts_runtime_isNullish(source) ? [] : ts_runtime_argumentList(source)
    return ts_runtime_dynamicInvoke(target, receiver ?? ts_runtime_undefined(), arguments*)
}

ts_runtime_argumentList(source) {
    if Type(source) == "Array" && ObjGetBase(source) == Array.Prototype &&
        !ObjHasOwnProp(source, "ts_runtime_arrayPropertyState") && !ObjHasOwnProp(source, "ts_runtime_prototypeOverride") {
        ; A hole may observe a getter that changes subsequent slots.
        dense := true
        for index, value in source {
            if !IsSet(value) {
                dense := false
                break
            }
        }
        if dense
            return source.Clone()
    }
    if !ts_runtime_isObjectValue(source)
        throw TypeError("Expected an array-like object")
    length := Max(0, Min(9007199254740991, ts_runtime_toInteger(ts_runtime_dynamicRead(source, "length"))))
    arguments := []
    Loop length {
        if Type(source) == "Array" && source.Has(A_Index) && !ObjHasOwnProp(source, "ts_runtime_arrayPropertyState")
            arguments.Push(source[A_Index])
        else
            arguments.Push(ts_runtime_dynamicRead(source, String(A_Index - 1)))
    }
    return arguments
}

ts_runtime_functionBind(target, receiver := unset, bound*) {
    if ts_runtime_typeOf(target) != "function"
        throw TypeError("Function.bind requires a callable target")
    prototype := ts_runtime_objectGetPrototype(target)
    length := ts_runtime_objectHasOwn(target, "length") ? ts_runtime_dynamicRead(target, "length") : 0.0
    length := Type(length) == "Float" ? Float(Max(0, ts_runtime_toInteger(length) - bound.Length)) : 0.0
    label := ts_runtime_dynamicRead(target, "name")
    label := Type(label) == "String" ? label : ""
    implementation := ts_runtime_invokeBoundFunction.Bind(target, receiver ?? ts_runtime_undefined(), bound)
    constructible := ts_runtime_isConstructor(target)
    construct := constructible ? ts_runtime_constructBoundFunction.Bind(target, bound) : false
    callback := ts_runtime_IntrinsicFunction("bound " . label, length, implementation, construct)
    callback.DefineProp("ts_runtime_boundTarget", {Value: target})
    if constructible {
        callback.DefineProp("ts_runtime_boundConstructor", {Value: target})
        callback.DefineProp("ts_runtime_boundArguments", {Value: bound})
    }
    callback.PrototypeLink := prototype
    return callback
}

ts_runtime_invokeBoundFunction(target, receiver, bound, args*) {
    arguments := bound.Clone()
    arguments.Push(args*)
    return ts_runtime_dynamicInvoke(target, receiver, arguments*)
}

ts_runtime_constructBoundFunction(target, bound, args*) {
    arguments := bound.Clone()
    arguments.Push(args*)
    return ts_runtime_construct(target, arguments*)
}`

export const specialFunctionRuntime = `ts_runtime_specialFunctionPrototype(kind) {
    static prototypes := Map()
    if !prototypes.Has(kind) {
        prototype := ts_runtime_builtInPrototype(kind . "Function")
        prototypes[kind] := prototype
        prototype.PrototypeLink := ts_runtime_builtInPrototype("Function")
        create := ts_runtime_emptySpecialFunction.Bind(kind)
        constructor := ts_runtime_IntrinsicFunction(kind . "Function", 1.0, create, create)
        prototype.ts_runtime_originalConstructor := constructor
        constructor.PrototypeLink := ts_runtime_functionIntrinsic()
        ts_runtime_intrinsicProperty(constructor, "prototype", prototype, false, false)
        ts_runtime_intrinsicProperty(prototype, "constructor", constructor, false, true)
        ts_runtime_intrinsicProperty(prototype, ts_runtime_wellKnownSymbol("toStringTag"), kind . "Function", false, true)
        if kind != "Async" {
            generator := ts_runtime_generatorPrototype(kind)
            ts_runtime_intrinsicProperty(prototype, "prototype", generator, false, true)
            ts_runtime_intrinsicProperty(generator, "constructor", prototype, false, true)
        }
    }
    return prototypes[kind]
}

ts_runtime_isSpecialConstructor(value, kind) => value == ts_runtime_specialFunctionPrototype(kind).ts_runtime_originalConstructor

ts_runtime_isFunctionSubclass(value, kind) {
    if !IsObject(value) || !ObjHasOwnProp(value, "ts_runtime_defaultDerived") || ObjHasOwnProp(value, "ts_runtime_prototypeOverride")
        return false
    base := value.ts_runtime_defaultDerived
    if ObjGetBase(value) != base
        return false
    if kind == "Function"
        return ObjHasOwnProp(base.Prototype, "ts_runtime_builtinPrototype") && base.Prototype.ts_runtime_builtinPrototype == "Function"
    return ObjHasOwnProp(base, "ts_runtime_builtinConstructor") && ts_runtime_isSpecialConstructor(base.ts_runtime_builtinConstructor, kind)
}

ts_runtime_functionSubclassInstance(constructor, callback) {
    ts_runtime_installPrototype(callback, constructor.Prototype)
    return callback
}

ts_runtime_specialSource(callback, fragments) {
    text := ""
    for fragment in fragments
        text .= fragment
    callback.ts_runtime_sourceText := text
    return callback
}

ts_runtime_specialFunction(callback, kind) {
    if !ObjHasOwnProp(callback, "ts_runtime_callablePrototype") {
        prototype := ts_runtime_specialFunctionPrototype(kind)
        callback.DefineProp("ts_runtime_callablePrototype", {Value: prototype})
        if kind != "Async"
            ts_runtime_initializeGeneratorPrototype(callback, kind)
    }
    return callback
}

ts_runtime_initializeGeneratorPrototype(callback, kind) {
    if !ObjHasOwnProp(callback, "ts_runtime_generatorFunction") {
        callback.DefineProp("ts_runtime_generatorFunction", {Value: true})
        prototype := ts_runtime_RecordMap()
        prototype.PrototypeLink := ts_runtime_generatorPrototype(kind)
        ts_runtime_classStoreDescriptor(callback, ts_runtime_classKey("prototype"),
            Map("value", prototype, "writable", true, "enumerable", false, "configurable", false))
    }
}

ts_runtime_generatorInstancePrototype(callback, kind) {
    if Type(callback) != "ts_runtime_IntrinsicFunction"
        ts_runtime_initializeGeneratorPrototype(callback, kind)
    value := ts_runtime_dynamicRead(callback, "prototype")
    return ts_runtime_isObjectValue(value) ? value : ts_runtime_generatorPrototype(kind)
}

ts_runtime_emptySpecialFunction(kind, args*) {
    strings := ts_runtime_functionArgumentStrings(args*)
    ts_runtime_checkFunctionHashbang(strings)
    for argument in strings {
        if Trim(argument) != ""
            throw TypeError("Function source must be supplied as string literals")
    }
    callback := ts_runtime_IntrinsicFunction("anonymous", 0.0, false)
    callback.Implementation := ts_runtime_emptySpecialResult.Bind(kind, callback)
    callback.PrototypeLink := ts_runtime_specialFunctionPrototype(kind)
    if kind != "Async" {
        prototype := ts_runtime_RecordMap()
        prototype.PrototypeLink := ts_runtime_generatorPrototype(kind)
        ts_runtime_intrinsicProperty(callback, "prototype", prototype, true, false)
    }
    return callback
}

ts_runtime_emptySpecialResult(kind, callback, *) {
    switch kind {
    case "Async": return ts_runtime_promiseResolve(ts_runtime_undefined())
    case "Generator": return ts_runtime_Generator(0, ts_runtime_generatorInstancePrototype(callback, kind))
    case "AsyncGenerator": return ts_runtime_AsyncGenerator(0, ts_runtime_generatorInstancePrototype(callback, kind))
    }
}`

export const literalFunctionRuntime = `ts_runtime_literalFunction(callback, arity, fragments, strict) {
    source := ""
    for fragment in fragments
        source .= fragment
    return ts_runtime_createFunctionObject(ts_runtime_invokeLiteralFunction.Bind(callback, strict), arity, source)
}

ts_runtime_invokeLiteralFunction(callback, strict, receiver, args*) {
    if !strict
        receiver := ts_runtime_isNullish(receiver) ? ts_runtime_globalObject() : ts_runtime_objectConvert(receiver)
    return ts_runtime_dynamicInvoke(callback, receiver, args*)
}`
