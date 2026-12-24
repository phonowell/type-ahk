export function bigintIntrinsic(full: boolean, keys?: ReadonlySet<string>) {
  return `ts_runtime_bigintIntrinsic() => ts_runtime_installedPrototype("BigInt").ts_runtime_originalConstructor

ts_runtime_installBigInt() {
    constructor := ts_runtime_IntrinsicFunction("BigInt", 1.0, ts_runtime_bigIntConvert, ts_runtime_rejectPrimitiveConstruction)
    prototype := ts_runtime_builtInPrototype("BigInt")
${full ? '    ts_runtime_installNumericLocaleString(prototype, "BigInt")' : ''}
    ts_runtime_intrinsicProperty(constructor, "prototype", prototype, false, false)
    ts_runtime_intrinsicProperty(prototype, "constructor", constructor)
    ts_runtime_intrinsicProperty(prototype, "toString", ts_runtime_IntrinsicFunction("toString", 0.0, ts_runtime_bigIntString, false, true))
    ts_runtime_intrinsicProperty(prototype, "valueOf", ts_runtime_IntrinsicFunction("valueOf", 0.0, ts_runtime_bigIntValueOf, false, true))
    ts_runtime_intrinsicProperty(prototype, ts_runtime_wellKnownSymbol("toStringTag"), "BigInt", false, true)
${!keys || keys.has('asIntN') ? `    ts_runtime_intrinsicProperty(constructor, "asIntN", ts_runtime_IntrinsicFunction("asIntN", 2.0, ts_runtime_bigIntWidth.Bind(true)))
` : ''}${!keys || keys.has('asUintN') ? `    ts_runtime_intrinsicProperty(constructor, "asUintN", ts_runtime_IntrinsicFunction("asUintN", 2.0, ts_runtime_bigIntWidth.Bind(false)))
` : ''}    prototype.ts_runtime_originalConstructor := constructor
}

ts_runtime_bigIntValueOf(receiver, *) {
    if receiver is ts_runtime_PrimitiveBox
        receiver := receiver.Value
    if !(receiver is ts_runtime_BigInt)
        throw TypeError("Incompatible receiver for BigInt")
    return receiver
}

ts_runtime_bigIntString(receiver, radix := unset, *) {
    value := ts_runtime_bigIntValueOf(receiver).Digits
    radix := !IsSet(radix) || radix == ts_runtime_undefined() ? 10 : ts_runtime_toInteger(radix)
    if radix < 2 || radix > 36
        throw ts_runtime_RangeError("Invalid BigInt radix")
    if radix == 10 || value == "0"
        return value
    negative := SubStr(value, 1, 1) == "-"
    digits := negative ? SubStr(value, 2) : value
    divisor := String(Integer(radix))
    result := ""
    while digits != "0" {
        division := ts_runtime_bigDivide(digits, divisor)
        result := SubStr("0123456789abcdefghijklmnopqrstuvwxyz", Integer(division.remainder) + 1, 1) . result
        digits := division.quotient
    }
    return negative ? "-" . result : result
}`
}

export const bigintIntrinsicRuntime = bigintIntrinsic(true)
export const bigintProtocol = bigintIntrinsic(false)
