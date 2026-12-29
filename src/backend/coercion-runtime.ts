const whitespace = '`t`n`v`f`r \u00A0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007'
  + '\u2008\u2009\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF'

export const coercionRuntime = (htmlDda: boolean) => String.raw`ts_runtime_looseEqual(left, right) {
    leftType := Type(left)
    rightType := Type(right)
${htmlDda ? `    if leftType == "ts_runtime_HTMLDDA" && ts_runtime_isNullish(right)
        || rightType == "ts_runtime_HTMLDDA" && ts_runtime_isNullish(left)
        return true
` : ''}    if leftType == rightType
        return ts_runtime_strictEqual(left, right) || ts_runtime_isNullish(left) && ts_runtime_isNullish(right)
    if ts_runtime_isNullish(left) || ts_runtime_isNullish(right)
        return false
    leftObject := ts_runtime_isObjectValue(left)
    rightObject := ts_runtime_isObjectValue(right)
    if leftObject && rightObject
        return left == right
    if leftType == "Integer"
        return ts_runtime_looseEqual(Float(left), right)
    if rightType == "Integer"
        return ts_runtime_looseEqual(left, Float(right))
    if leftObject
        return ts_runtime_looseEqual(ts_runtime_toPrimitive(left), right)
    if rightObject
        return ts_runtime_looseEqual(left, ts_runtime_toPrimitive(right))
    if rightType == "ts_runtime_BigInt" || leftType == "String" && rightType == "Float"
        return ts_runtime_looseEqual(right, left)
    if leftType == "ts_runtime_BigInt" {
        if rightType == "String"
            return left.Digits == ts_runtime_integerText(ts_runtime_trimNumber(right))
        if rightType == "Float"
            return ts_runtime_bigNumberOrder(left.Digits, right) == 0
        return false
    }
    if leftType == "Float" && rightType == "String" {
        number := ts_runtime_numericText(right)
        return Type(number) == "Float" && left == number
    }
    return false
}

ts_runtime_isObjectValue(value) {
    return IsObject(value) && Type(value) != "ts_runtime_BigInt" && Type(value) != "ts_runtime_SymbolValue" && !ts_runtime_isNullish(value)
}

ts_runtime_toPrimitive(value, hint := "default") {
    if !ts_runtime_isObjectValue(value)
        return value
    callback := ts_runtime_readKey(value, ts_runtime_wellKnownSymbol("toPrimitive"))
    if !ts_runtime_isNullish(callback) {
        if ts_runtime_typeOf(callback) != "function"
            throw TypeError("Symbol.toPrimitive must be callable")
        result := ts_runtime_dynamicInvoke(callback, value, hint)
        if ts_runtime_isObjectValue(result)
            throw TypeError("Symbol.toPrimitive must return a primitive")
        return result
    }
    methods := hint == "string" ? ["toString", "valueOf"] : ["valueOf", "toString"]
    for method in methods {
        callback := ts_runtime_readKey(value, method)
        if ts_runtime_typeOf(callback) == "function" {
            result := ts_runtime_dynamicInvoke(callback, value)
            if !ts_runtime_isObjectValue(result)
                return result
        }
    }
    throw TypeError("Cannot convert the object to a primitive")
}

ts_runtime_arrayPrimitive(items, separator, length) {
    static active := Map()
    if active.Has(items)
        return ""
    active[items] := true
    text := ""
    try {
        Loop length {
            if A_Index > 1
                text .= separator
            item := ts_runtime_arrayLikeGet(items, A_Index - 1)
            if !ts_runtime_isNullish(item)
                text .= ts_runtime_toString(ts_runtime_toPrimitive(item, "string"))
        }
    } finally {
        active.Delete(items)
    }
    return text
}

ts_runtime_trimNumber(value, start := true, finish := true) {
    static spaces := "${whitespace}"
    return start ? (finish ? Trim(value, spaces) : LTrim(value, spaces)) : RTrim(value, spaces)
}

; After trimming, numeric syntax contains only nonzero ASCII units.
; PCRE rejects unpaired UTF-16, even beyond a valid decimal prefix.
ts_runtime_numericPrefix(&text) {
    pointer := StrPtr(text)
    Loop StrLen(text) {
        unit := NumGet(pointer, (A_Index - 1) * 2, "UShort")
        if !unit || unit > 127
            return A_Index - 1
    }
    return StrLen(text)
}

ts_runtime_numericText(value) {
    text := ts_runtime_trimNumber(value)
    if ts_runtime_numericPrefix(&text) != StrLen(text)
        return ts_runtime_undefined()
    if text == "Infinity" || text == "+Infinity"
        return ts_runtime_numberConstant("positiveInfinity")
    if text == "-Infinity"
        return ts_runtime_numberConstant("negativeInfinity")
    if RegExMatch(text, "\A[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?\z")
        return Float(text)
    digits := ts_runtime_integerText(text)
    return StrLen(digits) ? Float(digits) : ts_runtime_undefined()
}

ts_runtime_primitiveToNumeric(value) {
    switch Type(value) {
    case "Float": return value
    case "Integer": return Float(value)
    case "String": value := ts_runtime_numericText(value)
    case "ts_runtime_SymbolValue": throw TypeError("Cannot convert a symbol to a number")
    }
    if value == ts_runtime_null()
        return Float(0)
    if value == ts_runtime_undefined()
        return ts_runtime_numberConstant("nan")
    return value
}

ts_runtime_toNumeric(value) {
    if value is Float
        return value
    return ts_runtime_primitiveToNumeric(ts_runtime_toPrimitive(value, "number"))
}

ts_runtime_toInteger(value) {
    number := ts_runtime_toNumeric(value)
    if Type(number) != "Float"
        throw TypeError("Cannot convert BigInt to Number")
    if ts_runtime_numberIsNaN(number)
        return 0
    if !ts_runtime_numberIsFinite(number) || Abs(number) >= 4503599627370496
        return number
    return number < 0 ? Ceil(number) : Floor(number)
}

ts_runtime_toIndex(value) {
    index := ts_runtime_toInteger(value)
    if index < 0 || index > 9007199254740991
        throw ts_runtime_RangeError("Invalid index")
    return index
}

ts_runtime_relativeIndex(index, length) {
    return index < 0 ? Max(length + index, 0) : Min(index, length)
}

ts_runtime_integerText(text) {
    if ts_runtime_numericPrefix(&text) != StrLen(text)
        return ""
    if text == ""
        return "0"
    if RegExMatch(text, "\A([+-]?)([0-9]+)\z", &decimal) {
        digits := LTrim(decimal[2], "0")
        return digits == "" ? "0" : (decimal[1] == "-" ? "-" : "") . digits
    }
    if !RegExMatch(text, "i)\A0(?:x[0-9a-f]+|o[0-7]+|b[01]+)\z")
        return ""
    radix := Map("x", 16, "o", 8, "b", 2)[StrLower(SubStr(text, 2, 1))]
    digits := "0"
    Loop Parse StrLower(SubStr(text, 3)) {
        digit := InStr("0123456789abcdef", A_LoopField) - 1
        digits := ts_runtime_bigAdd(ts_runtime_bigMultiply(digits, String(radix)), String(digit))
    }
    return digits
}

ts_runtime_bigNumberOrder(digits, number) {
    integer := ts_runtime_doubleIntegralDigits(number, &hasFraction, &negative)
    if integer == ""
        return hasFraction ? ts_runtime_undefined() : negative ? 1 : -1
    if negative && integer != "0"
        integer := "-" . integer
    order := ts_runtime_bigDigitsOrder(digits, integer)
    return !order && hasFraction ? negative ? 1 : -1 : order
}

ts_runtime_doubleIntegralDigits(number, &hasFraction, &negative) {
    ; Decode the binary64 value to compare its integer part without rounding it to decimal.
    bits := Buffer(8)
    NumPut("Double", number, bits)
    low := NumGet(bits, 0, "UInt")
    high := NumGet(bits, 4, "UInt")
    power := ((high >> 20) & 0x7ff) - 1023
    negative := (high >> 31) != 0
    fraction := ((high & 0xfffff) << 32) | low
    if power == 1024 {
        hasFraction := fraction != 0
        return ""
    }
    if power < 0 {
        integer := "0"
        hasFraction := number != 0
    } else {
        significand := (1 << 52) | fraction
        if power <= 52 {
            shift := 52 - power
            integer := String(significand >> shift)
            hasFraction := (significand & ((1 << shift) - 1)) != 0
        } else {
            integer := ts_runtime_bigMultiply(String(significand), ts_runtime_bigPower("2", String(power - 52)))
            hasFraction := false
        }
    }
    return integer
}`

export const numericUpdateRuntime = `ts_runtime_stepNumeric(value, increment) {
    if value is ts_runtime_BigInt
        return ts_runtime_bigints(increment ? "+" : "-", value, ts_runtime_BigInt("1"))
    return increment ? value + Float(1) : value - Float(1)
}`

export const relationalRuntime = `ts_runtime_relational(operator, left, right) {
    if left is Float && right is Float {
        if left != left || right != right
            return false
        switch operator {
        case "<": return left < right
        case "<=": return left <= right
        case ">": return left > right
        case ">=": return left >= right
        }
    } else if Type(left) == "String" && Type(right) == "String"
        order := ts_runtime_utf16Order(left, right)
    else {
        left := ts_runtime_toPrimitive(left, "number")
        right := ts_runtime_toPrimitive(right, "number")
        order := ts_runtime_relationalOrder(left, right)
        if IsObject(order)
            return false
    }
    switch operator {
    case "<": return order < 0
    case "<=": return order <= 0
    case ">": return order > 0
    case ">=": return order >= 0
    }
}

ts_runtime_relationalOrder(left, right) {
    leftType := Type(left)
    rightType := Type(right)
    if leftType == "String" && rightType == "String"
        return ts_runtime_utf16Order(left, right)
    if leftType == "ts_runtime_BigInt" && rightType == "String" {
        digits := ts_runtime_integerText(ts_runtime_trimNumber(right))
        return StrLen(digits) ? ts_runtime_bigDigitsOrder(left.Digits, digits) : ts_runtime_undefined()
    }
    if leftType == "String" && rightType == "ts_runtime_BigInt" {
        digits := ts_runtime_integerText(ts_runtime_trimNumber(left))
        return StrLen(digits) ? ts_runtime_bigDigitsOrder(digits, right.Digits) : ts_runtime_undefined()
    }
    lhs := ts_runtime_primitiveToNumeric(left)
    rhs := ts_runtime_primitiveToNumeric(right)
    if ts_runtime_numberIsNaN(lhs) || ts_runtime_numberIsNaN(rhs)
        return ts_runtime_undefined()
    if lhs is ts_runtime_BigInt {
        if rhs is ts_runtime_BigInt
            return ts_runtime_bigDigitsOrder(lhs.Digits, rhs.Digits)
        return ts_runtime_bigNumberOrder(lhs.Digits, rhs)
    }
    if rhs is ts_runtime_BigInt {
        order := ts_runtime_bigNumberOrder(rhs.Digits, lhs)
        return IsObject(order) ? order : -order
    }
    return lhs < rhs ? -1 : lhs > rhs ? 1 : 0
}`

export const utf16OrderRuntime = `ts_runtime_utf16Order(left, right) {
    return DllCall("CompareStringOrdinal", "Ptr", StrPtr(left), "Int", StrLen(left),
        "Ptr", StrPtr(right), "Int", StrLen(right), "Int", false, "Int") - 2
}`

export const arithmeticRuntime = `ts_runtime_arithmetic(operator, left, right) {
    if operator == "+" && left is String && right is String
        return left . right
    if !(left is Float && right is Float) {
        hint := operator == "+" ? "default" : "number"
        left := ts_runtime_toPrimitive(left, hint)
        if operator == "+" {
            right := ts_runtime_toPrimitive(right, hint)
            if Type(left) == "String" || Type(right) == "String"
                return ts_runtime_toString(left) . ts_runtime_toString(right)
            left := ts_runtime_primitiveToNumeric(left)
            right := ts_runtime_primitiveToNumeric(right)
        } else {
            left := ts_runtime_primitiveToNumeric(left)
            right := ts_runtime_primitiveToNumeric(ts_runtime_toPrimitive(right, hint))
        }
        if (left is ts_runtime_BigInt) != (right is ts_runtime_BigInt)
            throw TypeError("Cannot mix BigInt and Number in arithmetic")
        if left is ts_runtime_BigInt {
            if operator == ">>>"
                throw TypeError("BigInt does not support unsigned right shift")
            return ts_runtime_bigints(operator, left, right)
        }
    }
    switch operator {
    case "+": return left + right
    case "-": return left - right
    case "*": return left * right
    case "/": return ts_runtime_numberDivide(left, right)
    case "%": return ts_runtime_numberRemainder(left, right)
    case "**": return ts_runtime_numberPower(left, right)
    default: return ts_runtime_bitwise(operator, left, right)
    }
}

ts_runtime_numericUnary(operator, value) {
    value := ts_runtime_toNumeric(value)
    if value is ts_runtime_BigInt {
        if operator == "+"
            throw TypeError("Cannot convert BigInt with unary plus")
        return ts_runtime_bigints("-", ts_runtime_BigInt(operator == "~" ? "-1" : "0"), value)
    }
    switch operator {
    case "+": return value
    case "-": return -value
    case "~": return ts_runtime_bitwise(operator, value)
    }
}

ts_runtime_numberConvert(value := unset) {
    if !IsSet(value)
        return Float(0)
    value := ts_runtime_toNumeric(value)
    return value is ts_runtime_BigInt ? Float(value.Digits) : value
}`
