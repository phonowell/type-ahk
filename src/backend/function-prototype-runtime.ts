export const functionPrototypeRuntime = `class ts_runtime_FunctionPrototype extends ts_runtime_RecordMap {
    Call(*) => ts_runtime_undefined()
}

ts_runtime_installFunctionPrototype(prototype) {
    ts_runtime_intrinsicProperty(prototype, "length", 0.0, false, true)
    ts_runtime_intrinsicProperty(prototype, "name", "", false, true)
    ts_runtime_intrinsicProperty(prototype, "call",
        ts_runtime_IntrinsicFunction("call", 1.0, ts_runtime_functionCall, false, true), true, true)
    ts_runtime_intrinsicProperty(prototype, "apply",
        ts_runtime_IntrinsicFunction("apply", 2.0, ts_runtime_functionApply, false, true), true, true)
    ts_runtime_intrinsicProperty(prototype, "bind",
        ts_runtime_IntrinsicFunction("bind", 1.0, ts_runtime_functionBind, false, true), true, true)
    ts_runtime_intrinsicProperty(prototype, "toString",
        ts_runtime_IntrinsicFunction("toString", 0.0, ts_runtime_functionToString, false, true), true, true)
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
    label := ts_runtime_dynamicRead(target, "name")
    length := ts_runtime_dynamicRead(target, "length")
    label := Type(label) == "String" ? label : ""
    length := Type(length) == "Float" && length == length ? Max(0.0, length - bound.Length) : 0.0
    implementation := ts_runtime_invokeBoundFunction.Bind(target, receiver ?? ts_runtime_undefined(), bound)
    constructible := ts_runtime_isConstructor(target)
    construct := constructible ? ts_runtime_constructBoundFunction.Bind(target, bound) : false
    callback := ts_runtime_IntrinsicFunction("bound " . label, length, implementation, construct)
    if constructible {
        callback.DefineProp("ts_runtime_boundConstructor", {Value: target})
        callback.DefineProp("ts_runtime_boundArguments", {Value: bound})
    }
    callback.PrototypeLink := ts_runtime_objectGetPrototype(target)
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
