export const numberRuntime = `ts_runtime_numberConstant(kind) {
    static nan, positiveInfinity, negativeInfinity, negativeZero
    switch kind {
    case "nan": return nan ?? (nan := ts_runtime_numberFromHighWord(0x7ff80000))
    case "positiveInfinity": return positiveInfinity ?? (positiveInfinity := ts_runtime_numberFromHighWord(0x7ff00000))
    case "negativeInfinity": return negativeInfinity ?? (negativeInfinity := ts_runtime_numberFromHighWord(0xfff00000))
    case "negativeZero": return negativeZero ?? (negativeZero := ts_runtime_numberFromHighWord(0x80000000))
    }
}

ts_runtime_numberFromHighWord(high) {
    bits := Buffer(8, 0)
    NumPut("UInt", high, bits, 4)
    return NumGet(bits, 0, "Double")
}

ts_runtime_numberNegative(value) {
    bits := Buffer(8)
    NumPut("Double", value, bits)
    return (NumGet(bits, 4, "UInt") & 0x80000000) != 0
}

ts_runtime_numberIsNaN(value) => Type(value) == "Float" && value != value

ts_runtime_numberIsFinite(value) => value is Float && value - value == 0

ts_runtime_numberIsInteger(safe, value := unset, extra*) {
    if !IsSet(value) || !ts_runtime_numberIsFinite(value)
        return false
    if safe && Abs(value) > 9007199254740991
        return false
    return Abs(value) >= 4503599627370496 || value == Floor(value)
}

ts_runtime_numberDivide(left, right) {
    if right != 0
        return left / right
    if left == 0 || ts_runtime_numberIsNaN(left)
        return ts_runtime_numberConstant("nan")
    negative := ts_runtime_numberNegative(left) != ts_runtime_numberNegative(right)
    return ts_runtime_numberConstant(negative ? "negativeInfinity" : "positiveInfinity")
}

ts_runtime_numberRemainder(left, right) {
    if !(left is Float) || left - left != 0 || right != right || right == 0
        return ts_runtime_numberConstant("nan")
    if !(right is Float) || right - right != 0 || left == 0
        return left
    result := Mod(left, right)
    if result == 0 && left < 0
        return ts_runtime_numberConstant("negativeZero")
    return result
}

ts_runtime_numberPower(base, exponent) {
    if exponent == 0
        return Float(1)
    if ts_runtime_numberIsNaN(base) || ts_runtime_numberIsNaN(exponent)
        return ts_runtime_numberConstant("nan")
    if !ts_runtime_numberIsFinite(exponent) {
        magnitude := Abs(base)
        if magnitude == 1
            return ts_runtime_numberConstant("nan")
        return (magnitude > 1) == (exponent > 0) ? ts_runtime_numberConstant("positiveInfinity") : Float(0)
    }
    if base == 0 || !ts_runtime_numberIsFinite(base) {
        negative := ts_runtime_numberNegative(base) && Abs(Mod(exponent, Float(2))) == 1
        if (base == 0) == (exponent > 0)
            return negative ? ts_runtime_numberConstant("negativeZero") : Float(0)
        return ts_runtime_numberConstant(negative ? "negativeInfinity" : "positiveInfinity")
    }
    if base < 0 && Mod(exponent, Float(1)) != 0
        return ts_runtime_numberConstant("nan")
    return base ** exponent
}`
