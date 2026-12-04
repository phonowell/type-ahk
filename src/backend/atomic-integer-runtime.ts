export const atomicIntegerRuntime = `ts_runtime_atomicInteger(operation, view := unset, index := unset, input := unset, replacement := unset, *) {
    if !IsSet(view) || !(view is ts_runtime_TypedArray) || (view.Kind != "integer" && !view.IsBigInteger())
        throw TypeError("Atomics requires an unclamped integer typed array")
    view.RequireValid()
    length := view.Count
    position := ts_runtime_bufferIndex(index ?? ts_runtime_undefined())
    if position >= length
        throw ts_runtime_RangeError("Invalid atomic index")
    big := view.IsBigInteger()
    if operation != "load" {
        value := input ?? ts_runtime_undefined()
        value := big ? ts_runtime_coerceBigInt(value) : Float(ts_runtime_toInteger(value))
        converted := view.Convert(value)
        if operation == "compareExchange" {
            incoming := view.Convert(replacement ?? ts_runtime_undefined())
            if big
                converted := ts_runtime_bigIntWidth(view.Kind == "big-signed", 64.0, converted)
        }
    }
    prior := A_IsCritical
    Critical("On")
    try {
        view.RequireValid()
        if position >= view.Count
            throw TypeError("Atomic index is outside the resized view")
        if operation == "store" {
            view.Store(position, converted)
            return value
        }
        previous := view.Read(position)
        switch operation {
        case "load":
            return previous
        case "compareExchange":
            same := big ? ts_runtime_strictEqual(previous, converted)
                : ((Integer(previous) - converted) & ((1 << (view.Width * 8)) - 1)) == 0
            if same
                view.Store(position, incoming)
        case "exchange":
            view.Store(position, converted)
        default:
            updated := big ? ts_runtime_bigints(operation, previous, converted)
                : ts_runtime_atomicNumber(operation, Integer(previous), converted)
            view.Store(position, view.Convert(updated))
        }
        return previous
    } finally {
        Critical(prior ? prior : "Off")
    }
}

ts_runtime_atomicNumber(operation, left, right) {
    switch operation {
    case "+": return Float(left + right)
    case "-": return Float(left - right)
    case "&": return Float(left & right)
    case "|": return Float(left | right)
    case "^": return Float(left ^ right)
    }
}`
