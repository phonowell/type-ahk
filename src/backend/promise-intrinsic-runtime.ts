const staticMethods = [
  ['all', 1], ['allSettled', 1], ['any', 1], ['race', 1],
  ['reject', 1], ['resolve', 1], ['withResolvers', 0],
] as const
const methodDefinitions = staticMethods.map(([key, length]) => {
  return `    ts_runtime_intrinsicProperty(constructor, "${key}", ts_runtime_IntrinsicFunction("${key}", ${length}.0, ts_runtime_promiseStatic.Bind("${key}"), false, true), true, true)`
}).join('\n')

export const promiseIntrinsicRuntime = `ts_runtime_promiseIntrinsic() {
    static constructor := ts_runtime_newPromiseIntrinsic()
    return constructor
}

ts_runtime_newPromiseIntrinsic() {
    constructor := ts_runtime_IntrinsicFunction("Promise", 1.0, ts_runtime_callPromise, ts_runtime_newPromise)
    constructor.NativeClass := ts_runtime_Promise
    constructor.ts_runtime_validateArguments := ts_runtime_validatePromiseExecutor
    constructor.ts_runtime_classBaseFactory := ts_runtime_promiseClassBase
    prototype := ts_runtime_builtInPrototype("Promise")
    ts_runtime_intrinsicProperty(constructor, "prototype", prototype, false, false)
${methodDefinitions}
    species := ts_runtime_IntrinsicFunction("get [Symbol.species]", 0.0, ts_runtime_promiseSpecies, false, true)
    constructor.StoreDescriptor(ts_runtime_wellKnownSymbol("species"),
        Map("get", species, "set", ts_runtime_undefined(), "enumerable", false, "configurable", true))
    ts_runtime_intrinsicProperty(prototype, "constructor", constructor, true, true)
    ts_runtime_intrinsicProperty(prototype, "then", ts_runtime_IntrinsicFunction("then", 2.0, ts_runtime_promiseInvokeThen, false, true), true, true)
    ts_runtime_intrinsicProperty(prototype, "catch", ts_runtime_IntrinsicFunction("catch", 1.0, ts_runtime_promiseInvokeCatch, false, true), true, true)
    ts_runtime_intrinsicProperty(prototype, "finally", ts_runtime_IntrinsicFunction("finally", 1.0, ts_runtime_promiseInvokeFinally, false, true), true, true)
    ts_runtime_intrinsicProperty(prototype, ts_runtime_wellKnownSymbol("toStringTag"), "Promise", false, true)
    return constructor
}

ts_runtime_callPromise(*) {
    throw TypeError("Promise constructor requires new")
}

ts_runtime_promiseSpecies(receiver, *) => receiver

ts_runtime_promiseClassBase() {
    static adapter := ts_runtime_createPromiseClassBase()
    return adapter
}

ts_runtime_createPromiseClassBase() {
    adapter := ts_runtime_createClass(ts_runtime_Promise)
    adapter.Prototype.DefineProp("ts_runtime_builtinPrototype", {Value: "Promise"})
    adapter.DefineProp("ts_runtime_builtinConstructor", {Value: ts_runtime_promiseIntrinsic()})
    ts_runtime_defineClassMethod(adapter.Prototype, "__New", ts_runtime_superPromise)
    return adapter
}

ts_runtime_superPromise(receiver, executor := unset, *) {
    receiver.State := 0
    receiver.Resolved := false
    receiver.Jobs := []
    ts_runtime_runPromiseExecutor(receiver, executor ?? ts_runtime_undefined())
}

ts_runtime_promiseStatic(method, receiver, value := unset, *) {
    value := value ?? ts_runtime_undefined()
    switch method {
    case "resolve": return ts_runtime_resolvePromiseWith(receiver, value)
    case "reject":
        capability := ts_runtime_newPromiseCapability(receiver)
        ts_runtime_dynamicInvoke(capability.Reject, ts_runtime_undefined(), value)
        return capability.Promise
    case "withResolvers":
        capability := ts_runtime_newPromiseCapability(receiver)
        return ts_runtime_RecordMap("promise", capability.Promise, "resolve", capability.Resolve, "reject", capability.Reject)
    default: return ts_runtime_promiseCombine(method, receiver, value)
    }
}

ts_runtime_promiseInvokeThen(receiver, fulfilled := unset, rejected := unset, *) {
    if !ts_runtime_isPromise(receiver)
        throw TypeError("Promise.prototype.then requires a Promise receiver")
    constructor := ts_runtime_speciesConstructor(receiver, ts_runtime_promiseIntrinsic())
    return ts_runtime_promiseThen(receiver, fulfilled?, rejected?, ts_runtime_newPromiseCapability(constructor))
}

ts_runtime_promiseInvokeCatch(receiver, rejected := unset, *) {
    then := ts_runtime_dynamicRead(receiver, "then")
    return ts_runtime_dynamicInvoke(then, receiver, ts_runtime_undefined(), rejected ?? ts_runtime_undefined())
}

ts_runtime_promiseInvokeFinally(receiver, callback := unset, *) {
    if !ts_runtime_isObjectValue(receiver)
        throw TypeError("Promise.prototype.finally requires an object receiver")
    constructor := ts_runtime_speciesConstructor(receiver, ts_runtime_promiseIntrinsic())
    callback := callback ?? ts_runtime_undefined()
    if ts_runtime_typeOf(callback) == "function" {
        fulfilled := ts_runtime_IntrinsicFunction("", 1.0, finish.Bind(false))
        rejected := ts_runtime_IntrinsicFunction("", 1.0, finish.Bind(true))
    } else {
        fulfilled := callback
        rejected := callback
    }
    return ts_runtime_dynamicInvoke(ts_runtime_dynamicRead(receiver, "then"), receiver, fulfilled, rejected)

    finish(rejected, value := unset, *) {
        value := value ?? ts_runtime_undefined()
        cleanup := ts_runtime_resolvePromiseWith(constructor, ts_runtime_dynamicInvoke(callback, ts_runtime_undefined()))
        return ts_runtime_dynamicInvoke(ts_runtime_dynamicRead(cleanup, "then"), cleanup, preserve)

        preserve(*) {
            if rejected
                throw value
            return value
        }
    }
}`
