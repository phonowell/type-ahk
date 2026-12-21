export const stringIntrinsicRuntime = `ts_runtime_stringIntrinsic() {
    static instance := ts_runtime_newStringIntrinsic()
    return instance
}

ts_runtime_newStringIntrinsic() {
    stringFunction := ts_runtime_IntrinsicFunction("String", 1.0, ts_runtime_stringConvert, ts_runtime_BoxedString)
    prototype := ts_runtime_builtInPrototype("String")
    ts_runtime_intrinsicProperty(stringFunction, "prototype", prototype, false, false)
    ts_runtime_intrinsicProperty(prototype, "constructor", stringFunction, true, true)
    ts_runtime_installStringPrototype(prototype)
    for method, arity in Map("fromCharCode", 1.0, "fromCodePoint", 1.0, "raw", 1.0)
        ts_runtime_intrinsicProperty(stringFunction, method,
            ts_runtime_IntrinsicFunction(method, arity, ts_runtime_stringConstruct.Bind(method)), true, true)
    stringFunction.OriginalCharCode := stringFunction["fromCharCode"]
    return stringFunction
}

ts_runtime_originalCharCode() {
    fn := ts_runtime_stringIntrinsic()
    return fn.Get("fromCharCode", false) == fn.OriginalCharCode
}

ts_runtime_stringStaticMethod(key) {
    stringFunction := ts_runtime_stringIntrinsic()
    return ts_runtime_bindReceiver(stringFunction[key], stringFunction)
}`
