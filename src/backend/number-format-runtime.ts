export const numberToStringMethodRuntime = `ts_runtime_numberToStringMethod(receiver) {
    if ts_runtime_isNullish(receiver)
        throw TypeError("Cannot read toString from null or undefined")
    static method := ts_runtime_receiverFunction(ts_runtime_numberToString)
    return method
}

ts_runtime_numberToString(receiver, radix := unset, extra*) {
    if Type(receiver) != "Float"
        throw TypeError("Number.toString requires a numeric receiver")
    if IsSet(radix) && radix != ts_runtime_undefined() && ts_runtime_toInteger(radix) != 10
        throw ts_runtime_RangeError("Only radix 10 is supported")
    return ts_runtime_numberString(receiver)
}`

export const numberFormatRuntime = String.raw`ts_runtime_numberFormat(method, value, fraction := unset, extra*) {
    specified := IsSet(fraction) && fraction != ts_runtime_undefined()
    count := specified ? ts_runtime_toInteger(fraction) : 0
    exponential := method == "toExponential"
    finite := ts_runtime_numberIsFinite(value)
    if exponential && !finite
        return ts_runtime_numberString(value)
    if count < 0 || count > 100
        throw ts_runtime_RangeError("Fraction digits must be between 0 and 100")
    if !finite || !exponential && Abs(value) >= 1.0e21
        return ts_runtime_numberString(value)
    sign := value < 0 ? "-" : ""
    value := Abs(value)
    if exponential && !specified {
        text := ts_runtime_numberString(value)
        if InStr(text, "e")
            return sign . text
        point := InStr(text, ".")
        if !point
            point := StrLen(text) + 1
        digits := StrReplace(text, ".")
        leading := StrLen(digits) - StrLen(LTrim(digits, "0"))
        digits := Trim(digits, "0")
        return sign . ts_runtime_numberScientific(digits == "" ? "0" : digits, digits == "" ? 0 : point - leading - 2)
    }
    digits := ts_runtime_numberDecimal(value, &point)
    if exponential {
        width := count + 1
        rounded := ts_runtime_numberRoundDigits(digits, width)
        exponent := point - 1
        if StrLen(rounded) > width {
            rounded := SubStr(rounded, 1, width)
            exponent += 1
        }
        return sign . ts_runtime_numberScientific(rounded, exponent)
    }
    rounded := ts_runtime_numberRoundDigits(digits, point + count)
    if count == 0
        return sign . rounded
    size := StrLen(rounded)
    if size <= count
        return sign . "0." . ts_runtime_zeroes(count - size) . rounded
    return sign . SubStr(rounded, 1, size - count) . "." . SubStr(rounded, size - count + 1)
}

ts_runtime_numberScientific(digits, exponent) {
    significand := SubStr(digits, 1, 1)
    if StrLen(digits) > 1
        significand .= "." . SubStr(digits, 2)
    return significand . "e" . (exponent < 0 ? "" : "+") . exponent
}

ts_runtime_numberDecimal(value, &point) {
    if value == 0 {
        point := 1
        return "0"
    }
    bits := Buffer(8)
    NumPut("Double", value, bits)
    raw := NumGet(bits, 0, "Int64")
    biased := (raw >> 52) & 2047
    significand := raw & 0x000FFFFFFFFFFFFF
    if biased
        significand |= 0x0010000000000000
    exponent := Max(1, biased) - 1075
    ; m / 2^n equals m * 5^n / 10^n, so decimal rounding can operate on integer digits.
    factor := exponent < 0 ? 5 : 2
    digits := String(significand)
    count := Abs(exponent)
    while count {
        step := Min(count, 12)
        digits := ts_runtime_bigMultiply(digits, String(Integer(factor ** step)))
        count -= step
    }
    point := StrLen(digits) + Min(0, exponent)
    return digits
}

ts_runtime_numberRoundDigits(digits, width) {
    if width < 0
        return "0"
    size := StrLen(digits)
    if width >= size
        return digits . ts_runtime_zeroes(width - size)
    head := width ? SubStr(digits, 1, width) : "0"
    return Integer(SubStr(digits, width + 1, 1)) >= 5 ? ts_runtime_bigAdd(head, "1") : head
}`
