const staticMethods = [
  ['all', 1], ['allSettled', 1], ['any', 1], ['race', 1],
  ['reject', 1], ['resolve', 1], ['withResolvers', 0],
] as const
const methodDefinitions = staticMethods.map(([key, length]) => {
  const method = 'ts_runtime_promise' + key[0]!.toUpperCase() + key.slice(1)
  return `    ts_runtime_intrinsicProperty(constructor, "${key}", ts_runtime_IntrinsicFunction("${key}", ${length}.0, ts_runtime_promiseStatic.Bind(${method}), false, true), true, true)`
}).join('\n')

export const promiseIntrinsicRuntime = `ts_runtime_promiseIntrinsic() {
    static constructor := ts_runtime_newPromiseIntrinsic()
    return constructor
}

ts_runtime_newPromiseIntrinsic() {
    constructor := ts_runtime_IntrinsicFunction("Promise", 1.0, ts_runtime_callPromise, ts_runtime_newPromise)
    constructor.NativeClass := ts_runtime_Promise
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

ts_runtime_promiseStatic(method, receiver, args*) {
    if receiver != ts_runtime_promiseIntrinsic()
        throw TypeError("Promise static method requires the Promise constructor")
    return method.Call(args*)
}

ts_runtime_promiseInvokeThen(receiver, fulfilled := unset, rejected := unset, *) {
    if !(receiver is ts_runtime_Promise)
        throw TypeError("Promise.prototype.then requires a Promise receiver")
    return ts_runtime_promiseThen(receiver, fulfilled?, rejected?)
}

ts_runtime_promiseInvokeCatch(receiver, rejected := unset, *) {
    then := ts_runtime_dynamicRead(receiver, "then")
    return ts_runtime_dynamicInvoke(then, receiver, ts_runtime_undefined(), rejected ?? ts_runtime_undefined())
}

ts_runtime_promiseInvokeFinally(receiver, callback := unset, *) {
    if !(receiver is ts_runtime_Promise)
        throw TypeError("Promise.prototype.finally requires a Promise receiver")
    return ts_runtime_promiseFinally(receiver, callback?)
}`
