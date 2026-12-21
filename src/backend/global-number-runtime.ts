export const globalNumberRuntime = String.raw`ts_runtime_globalNumber(method, value := unset, radix := unset, extra*) {
    value := value ?? ts_runtime_undefined()
    if method == "isNaN" || method == "isFinite" {
        number := ts_runtime_toNumeric(value)
        if !(number is Float)
            throw TypeError("Cannot convert BigInt to Number")
        return method == "isNaN" ? ts_runtime_numberIsNaN(number) : ts_runtime_numberIsFinite(number)
    }
    text := ts_runtime_trimNumber(ts_runtime_stringCoerce(value), true, false)
    if method == "parseFloat" {
        length := ts_runtime_numericPrefix(&text)
        if length < StrLen(text)
            text := SubStr(text, 1, length)
        if !RegExMatch(text, "\A[+-]?(?:Infinity|(?:[0-9]+(?:[.][0-9]*)?|[.][0-9]+)(?:[eE][+-]?[0-9]+)?)", &match)
            return ts_runtime_numberConstant("nan")
        return ts_runtime_parseDecimal(match[0])
    }

    base := ts_runtime_toNumeric(radix ?? ts_runtime_undefined())
    if !(base is Float)
        throw TypeError("Cannot convert BigInt radix to Number")
    base := ts_runtime_int32(base)
    if base && (base < 2 || base > 36)
        return ts_runtime_numberConstant("nan")
    negative := SubStr(text, 1, 1) == "-"
    if negative || SubStr(text, 1, 1) == "+"
        text := SubStr(text, 2)
    if (!base || base == 16) && StrLower(SubStr(text, 1, 2)) == "0x"
        base := 16, text := SubStr(text, 3)
    if !base
        base := 10
    pointer := StrPtr(text)
    small := 0
    digits := "0"
    count := 0
    Loop StrLen(text) {
        unit := NumGet(pointer, (A_Index - 1) * 2, "UShort")
        index := unit >= 48 && unit <= 57 ? unit - 48
            : (unit | 32) >= 97 && (unit | 32) <= 122 ? (unit | 32) - 87 : -1
        if index < 0 || index >= base
            break
        count++
        if small >= 0 {
            next := small * base + index
            if next <= 9007199254740991 {
                small := next
                continue
            }
            digits := String(small)
            small := -1
        }
        digits := ts_runtime_bigAdd(ts_runtime_bigMultiply(digits, String(base)), String(index))
        if StrLen(digits) > 309
            break
    }
    if count && small > 0
        return Float(negative ? -small : small)
    return count ? ts_runtime_parseDecimal((negative ? "-" : "") . digits) : ts_runtime_numberConstant("nan")
}

ts_runtime_parseDecimal(text) {
    if text == "-Infinity"
        return ts_runtime_numberConstant("negativeInfinity")
    if text == "Infinity" || text == "+Infinity"
        return ts_runtime_numberConstant("positiveInfinity")
    return DllCall("ucrtbase\wcstod", "WStr", text, "Ptr", 0, "CDecl Double")
}`
