export const numberFormatRuntime = String.raw`ts_runtime_numberFormat(method, receiver, digitsArg := unset, extra*) {
    value := ts_runtime_scalarValueOf("Number", receiver)
    specified := IsSet(digitsArg) && digitsArg != ts_runtime_undefined()
    count := specified ? ts_runtime_toInteger(digitsArg) : method == "toString" ? 10 : 0
    if method == "toString" {
        if count < 2 || count > 36
            throw ts_runtime_RangeError("Radix must be between 2 and 36")
        if count == 10 || !ts_runtime_numberIsFinite(value) || value == 0
            return ts_runtime_numberString(value)
        return ts_runtime_numberRadix(value, Integer(count))
    }
    exponential := method == "toExponential"
    precision := method == "toPrecision"
    finite := ts_runtime_numberIsFinite(value)
    if (precision && !specified) || ((exponential || precision) && !finite)
        return ts_runtime_numberString(value)
    if count < (precision ? 1 : 0) || count > 100
        throw ts_runtime_RangeError("Number formatting precision is out of range")
    if !finite || (!precision && !exponential && Abs(value) >= 1.0e21)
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
    if exponential || precision {
        width := precision ? count : count + 1
        rounded := ts_runtime_numberRoundDigits(digits, width)
        exponent := point - 1
        if StrLen(rounded) > width {
            rounded := SubStr(rounded, 1, width)
            exponent += 1
        }
        if exponential || exponent < -6 || exponent >= width
            return sign . ts_runtime_numberScientific(rounded, exponent)
        if exponent < 0
            return sign . "0." . ts_runtime_zeroes(-exponent - 1) . rounded
        if exponent + 1 == width
            return sign . rounded
        return sign . SubStr(rounded, 1, exponent + 1) . "." . SubStr(rounded, exponent + 2)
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

ts_runtime_numberBinary(value, &significand, &exponent, &halfLowerSpacing) {
    bits := Buffer(8)
    NumPut("Double", value, bits)
    raw := NumGet(bits, 0, "Int64")
    biased := (raw >> 52) & 2047
    significand := raw & 0x000FFFFFFFFFFFFF
    if biased
        significand |= 0x0010000000000000
    exponent := Max(1, biased) - 1075
    halfLowerSpacing := biased > 1 && significand == 0x0010000000000000
}

ts_runtime_numberScale(digits, factor, count) {
    multiplier := String(factor)
    while count {
        step := Min(count, 8)
        chunk := 1
        Loop step
            chunk *= factor
        digits := ts_runtime_bigMultiply(digits, step == 1 ? multiplier : String(chunk))
        count -= step
    }
    return digits
}

ts_runtime_numberRadix(value, radix) {
    static alphabet := "0123456789abcdefghijklmnopqrstuvwxyz"
    sign := value < 0 ? "-" : ""
    magnitude := Abs(value)
    if magnitude <= 9007199254740991.0 && magnitude == Floor(magnitude)
        return sign . ts_runtime_radixInteger(Integer(magnitude), radix, alphabet)

    ts_runtime_numberBinary(magnitude, &significand, &binaryExponent, &halfLowerSpacing)
    ; Measure the center and both midpoint distances in units of 2^(binaryExponent - 2).
    midpointIncluded := !Mod(significand, 2)
    center := String(significand * 4)
    lower := halfLowerSpacing ? "1" : "2"
    upper := "2"
    divisor := "1"
    shift := binaryExponent - 2
    if shift < 0 {
        divisor := ts_runtime_numberScale(divisor, 2, -shift)
    } else {
        center := ts_runtime_numberScale(center, 2, shift)
        lower := ts_runtime_numberScale(lower, 2, shift)
        upper := ts_runtime_numberScale(upper, 2, shift)
    }

    leadingExponent := Floor(Log(magnitude) / Log(radix))
    if leadingExponent >= 0 {
        divisor := ts_runtime_numberScale(divisor, radix, leadingExponent)
    } else {
        center := ts_runtime_numberScale(center, radix, -leadingExponent)
        lower := ts_runtime_numberScale(lower, radix, -leadingExponent)
        upper := ts_runtime_numberScale(upper, radix, -leadingExponent)
    }
    while ts_runtime_bigCompare(center, divisor) < 0 {
        center := ts_runtime_bigMultiply(center, String(radix))
        lower := ts_runtime_bigMultiply(lower, String(radix))
        upper := ts_runtime_bigMultiply(upper, String(radix))
        leadingExponent -= 1
    }
    nextDivisor := ts_runtime_bigMultiply(divisor, String(radix))
    while ts_runtime_bigCompare(center, nextDivisor) >= 0 {
        divisor := nextDivisor
        nextDivisor := ts_runtime_bigMultiply(divisor, String(radix))
        leadingExponent += 1
    }

    ; Each prefix and its successor are the two candidates on the current radix grid.
    multiples := ["0"]
    Loop radix - 1
        multiples.Push(ts_runtime_bigAdd(multiples[A_Index], divisor))
    prefix := 0
    remainder := center
    Loop {
        low := 0
        high := radix - 1
        while low < high {
            digit := (low + high + 1) // 2
            if ts_runtime_bigCompare(remainder, multiples[digit + 1]) >= 0
                low := digit
            else
                high := digit - 1
        }
        prefix := prefix * radix + low
        remainder := ts_runtime_bigSubtract(remainder, multiples[low + 1])
        complement := ts_runtime_bigSubtract(divisor, remainder)
        below := ts_runtime_bigCompare(remainder, lower)
        above := ts_runtime_bigCompare(complement, upper)
        floorFits := below < 0 || (midpointIncluded && below == 0)
        ceilFits := above < 0 || (midpointIncluded && above == 0)
        if floorFits || ceilFits {
            distance := ts_runtime_bigCompare(remainder, complement)
            if ceilFits && (!floorFits || distance > 0 || (distance == 0 && Mod(prefix, 2)))
                prefix += 1
            point := leadingExponent + 1
            digits := ts_runtime_radixInteger(prefix, radix, alphabet)
            if StrLen(digits) > A_Index
                point += 1
            digits := RTrim(digits, "0")
            if point <= 0
                return sign . "0." . ts_runtime_zeroes(-point) . digits
            if point >= StrLen(digits)
                return sign . digits . ts_runtime_zeroes(point - StrLen(digits))
            return sign . SubStr(digits, 1, point) . "." . SubStr(digits, point + 1)
        }
        remainder := ts_runtime_bigMultiply(remainder, String(radix))
        lower := ts_runtime_bigMultiply(lower, String(radix))
        upper := ts_runtime_bigMultiply(upper, String(radix))
    }
}

ts_runtime_radixInteger(value, radix, alphabet) {
    digits := ""
    while value {
        digits := SubStr(alphabet, Mod(value, radix) + 1, 1) . digits
        value //= radix
    }
    return digits
}

ts_runtime_numberDecimal(value, &point) {
    if value == 0 {
        point := 1
        return "0"
    }
    ts_runtime_numberBinary(value, &significand, &exponent, &halfLowerSpacing)
    ; m / 2^n equals m * 5^n / 10^n, so decimal rounding can operate on integer digits.
    factor := exponent < 0 ? 5 : 2
    digits := ts_runtime_numberScale(String(significand), factor, Abs(exponent))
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
