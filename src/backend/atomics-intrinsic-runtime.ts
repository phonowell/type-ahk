const operations = [
  ['load', 'atomicInteger', 'load', 2], ['store', 'atomicInteger', 'store', 3],
  ['exchange', 'atomicInteger', 'exchange', 3], ['compareExchange', 'atomicInteger', 'compareExchange', 4],
  ['add', 'atomicInteger', '+', 3], ['sub', 'atomicInteger', '-', 3], ['and', 'atomicInteger', '&', 3],
  ['or', 'atomicInteger', '|', 3], ['xor', 'atomicInteger', '^', 3],
  ['wait', 'atomicWait', 'wait', 4], ['waitAsync', 'atomicWait', 'waitAsync', 4], ['notify', 'atomicWait', 'notify', 3],
] as const

const properties = operations.map(([name, helper, operation, arity]) =>
  `    ts_runtime_intrinsicProperty(object, "${name}", ts_runtime_IntrinsicFunction("${name}", ${arity}.0, ts_runtime_${helper}.Bind("${operation}")), true, true)`,
).join('\n')

export const atomicsIntrinsicRuntime = `ts_runtime_atomicsIntrinsic() {
    static object := ts_runtime_newAtomicsIntrinsic()
    return object
}

ts_runtime_newAtomicsIntrinsic() {
    object := ts_runtime_RecordMap()
${properties}
    ts_runtime_intrinsicProperty(object, "isLockFree", ts_runtime_IntrinsicFunction("isLockFree", 1.0, ts_runtime_atomicsIsLockFree), true, true)
    ts_runtime_intrinsicProperty(object, ts_runtime_wellKnownSymbol("toStringTag"), "Atomics", false, true)
    return object
}

ts_runtime_atomicsIsLockFree(size := unset, *) => ts_runtime_toInteger(size ?? ts_runtime_undefined()) == 4
`
