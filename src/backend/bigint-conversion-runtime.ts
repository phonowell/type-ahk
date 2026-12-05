export const bigintConversionRuntime = `ts_runtime_bigIntConvert(value := unset, extra*) {
    return ts_runtime_coerceBigInt(value ?? ts_runtime_undefined(), true)
}

ts_runtime_coerceBigInt(value, allowNumber := false) {
    value := ts_runtime_toPrimitive(value, "number")
    if value is ts_runtime_BigInt
        return value
    if Type(value) == "Integer"
        return ts_runtime_BigInt(value ? "1" : "0")
    if value is Float && allowNumber {
        if !ts_runtime_numberIsFinite(value)
            throw ts_runtime_RangeError("BigInt requires a finite integer")
        integer := ts_runtime_doubleIntegralDigits(value, &hasFraction, &negative)
        if hasFraction
            throw ts_runtime_RangeError("BigInt requires an integer")
        return ts_runtime_bigSigned(integer, negative)
    }
    if Type(value) == "String" {
        digits := ts_runtime_integerText(ts_runtime_trimNumber(value))
        if digits == ""
            throw ts_runtime_SyntaxError("Invalid BigInt text")
        return ts_runtime_BigInt(digits)
    }
    throw TypeError("Cannot convert value to BigInt")
}

ts_runtime_bigIntWidth(signed, width := unset, value := unset, extra*) {
    width := ts_runtime_toNumeric(width ?? ts_runtime_undefined())
    if !(width is Float)
        throw TypeError("BigInt width must convert to a Number")
    size := ts_runtime_toInteger(width)
    if size < 0 || size > 9007199254740991
        throw ts_runtime_RangeError("Invalid BigInt width")
    value := ts_runtime_coerceBigInt(value ?? ts_runtime_undefined())
    if size == 0
        return ts_runtime_BigInt("0")
    digits := value.Digits
    negative := SubStr(digits, 1, 1) == "-"
    if size > StrLen(digits) * 4 && (signed || !negative)
        return value
    modulus := ts_runtime_bigPower("2", String(Integer(size)))
    remainder := ts_runtime_bigModulo(digits, modulus)
    if signed && ts_runtime_bigCompare(remainder, ts_runtime_bigDivide(modulus, "2").quotient) >= 0
        return ts_runtime_bigSigned(ts_runtime_bigSubtract(modulus, remainder), true)
    return ts_runtime_BigInt(remainder)
}

ts_runtime_bigModulo(digits, modulus) {
    negative := SubStr(digits, 1, 1) == "-"
    remainder := ts_runtime_bigDivide(negative ? SubStr(digits, 2) : digits, modulus).remainder
    return negative && remainder != "0" ? ts_runtime_bigSubtract(modulus, remainder) : remainder
}`
