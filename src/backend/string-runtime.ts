export const stringCoercionRuntime = `ts_runtime_stringCoerce(value) {
    return value is String ? value : ts_runtime_toString(ts_runtime_toPrimitive(value, "string"))
}

ts_runtime_stringConvert(value := unset, extra*) {
    if !IsSet(value)
        return ""
    if Type(value) == "ts_runtime_SymbolValue" {
        description := value.Description == ts_runtime_undefined() ? "" : value.Description
        return "Symbol(" . description . ")"
    }
    return ts_runtime_stringCoerce(value)
}`

export const stringOperationsRuntime = String.raw`class ts_runtime_StringValue {
    ts_runtime_toStringMember() => this.Value

    ts_runtime_valueOfMember() => this.Value
}

class ts_runtime_BoxedString extends ts_runtime_StringValue {
    __New(value := unset, extra*) {
        this.Value := IsSet(value) ? ts_runtime_stringCoerce(value) : ""
    }
}

ts_runtime_stringSource(value) {
    if Type(value) == "String"
        return value
    if value is ts_runtime_StringValue
        return value.Value
    if IsObject(value) && ObjHasOwnProp(value, "ts_runtime_scalarPrototypeKind") && value.ts_runtime_scalarPrototypeKind == "String"
        return ""
    throw TypeError("Expected a String receiver")
}

ts_runtime_stringGet(value, key) {
    if value is String && key is Float && key >= 0 && key < StrLen(value) && key == Integer(key)
        return SubStr(value, Integer(key) + 1, 1)
    if value is Map
        return ts_runtime_dynamicRead(value, key)
    return ts_runtime_stringOwn(ts_runtime_stringSource(value), ts_runtime_propertyKey(key))
}

ts_runtime_stringOwn(text, key) {
    if Type(key) != "String"
        return ts_runtime_undefined()
    if key == "length"
        return Float(StrLen(text))
    if RegExMatch(key, "\A(?:0|[1-9][0-9]{0,9})\z") {
        index := Integer(key)
        if index < StrLen(text)
            return SubStr(text, index + 1, 1)
    }
    return ts_runtime_undefined()
}

ts_runtime_stringMethod(method, value, first := unset, second := unset, extra*) {
    text := ts_runtime_stringSource(value)
    length := StrLen(text)
    switch method {
    case "toString", "valueOf": return text
    case "concat":
        if IsSet(first)
            text .= ts_runtime_stringCoerce(first)
        if IsSet(second)
            text .= ts_runtime_stringCoerce(second)
        for value in extra
            text .= ts_runtime_stringCoerce(value)
        return text
    case "hasOwnProperty":
        return IsSet(first) && ts_runtime_stringGet(value, first) != ts_runtime_undefined()
    case "trim": return ts_runtime_trimNumber(text)
    case "repeat":
        count := IsSet(first) ? ts_runtime_toInteger(first) : 0
        if count < 0 || count == ts_runtime_numberConstant("positiveInfinity")
            throw ts_runtime_RangeError("Invalid repeat count")
        return ts_runtime_stringRepeat(text, count)
    case "padStart", "padEnd":
        targetLength := IsSet(first) ? ts_runtime_toInteger(first) : 0
        if targetLength <= length
            return text
        fill := IsSet(second) && second != ts_runtime_undefined() ? ts_runtime_stringCoerce(second) : " "
        if fill == ""
            return text
        missing := targetLength - length
        fillLength := StrLen(fill)
        padding := ts_runtime_stringRepeat(fill, Floor(missing / fillLength))
        padding .= SubStr(fill, 1, Mod(missing, fillLength))
        return method == "padStart" ? padding . text : text . padding
    case "at", "charAt", "charCodeAt", "codePointAt":
        index := IsSet(first) ? ts_runtime_toInteger(first) : 0
        if method == "at" && index < 0
            index += length
        if index < 0 || index >= length {
            if method == "charAt"
                return ""
            return method == "charCodeAt" ? ts_runtime_numberConstant("nan") : ts_runtime_undefined()
        }
        if method == "at" || method == "charAt"
            return SubStr(text, index + 1, 1)
        code := NumGet(StrPtr(text), index * 2, "UShort")
        if method == "codePointAt" && code >= 0xD800 && code <= 0xDBFF && index + 1 < length {
            trail := NumGet(StrPtr(text), (index + 1) * 2, "UShort")
            if trail >= 0xDC00 && trail <= 0xDFFF
                code := (code - 0xD800) * 1024 + trail - 0xDC00 + 0x10000
        }
        return Float(code)
    case "substr":
        start := IsSet(first) ? ts_runtime_relativeIndex(ts_runtime_toInteger(first), length) : 0
        count := IsSet(second) && second != ts_runtime_undefined() ? ts_runtime_toInteger(second) : length
        return count <= 0 || start >= length ? "" : SubStr(text, start + 1, Min(length - start, count))
    case "slice", "substring":
        start := IsSet(first) ? ts_runtime_toInteger(first) : 0
        finish := IsSet(second) && second != ts_runtime_undefined() ? ts_runtime_toInteger(second) : length
        if method == "slice" {
            start := ts_runtime_relativeIndex(start, length)
            finish := ts_runtime_relativeIndex(finish, length)
        } else {
            start := Max(0, Min(start, length))
            finish := Max(0, Min(finish, length))
            if start > finish
                swap := start, start := finish, finish := swap
        }
        return start < finish ? SubStr(text, start + 1, finish - start) : ""
    case "indexOf", "lastIndexOf", "includes", "startsWith", "endsWith":
        if method != "indexOf" && method != "lastIndexOf" && IsSet(first) && ts_runtime_regexpIsPattern(first)
            throw TypeError("Expected a non-RegExp search argument")
        needle := IsSet(first) ? ts_runtime_stringCoerce(first) : "undefined"
        if method == "lastIndexOf" {
            from := IsSet(second) ? ts_runtime_toNumeric(second) : ts_runtime_numberConstant("nan")
            position := ts_runtime_numberIsNaN(from) ? length : Max(0, Min(length, ts_runtime_toInteger(from)))
            width := StrLen(needle)
            if !width
                return Float(position)
            finish := Min(length, position + width)
            return Float(DllCall("FindStringOrdinal", "UInt", 0x00800000, "Ptr", StrPtr(text), "Int", finish,
                "Ptr", StrPtr(needle), "Int", width, "Int", false, "Int"))
        }
        endSearch := method == "endsWith"
        position := IsSet(second) && (!endSearch || second != ts_runtime_undefined())
            ? ts_runtime_toInteger(second) : (endSearch ? length : 0)
        position := Max(0, Min(position, length))
        needleLength := StrLen(needle)
        if method == "startsWith"
            return needleLength <= length - position && ts_runtime_stringMatchesAt(text, needle, position)
        if endSearch
            return needleLength <= position && ts_runtime_stringMatchesAt(text, needle, position - needleLength)
        index := ts_runtime_stringIndexOf(&text, &needle, position)
        return method == "includes" ? index != 0 : Float(index - 1)
    }
    throw Error("Unsupported String method", -1, method)
}

ts_runtime_stringRepeat(text, count) {
    length := StrLen(text)
    if !length || !count
        return ""
    if count > 0x1FFFFFFF / length
        throw ts_runtime_RangeError("Invalid string length")
    count := Integer(count)
    repeated := ""
    while count {
        if count & 1
            repeated .= text
        count >>= 1
        if count
            text .= text
    }
    return repeated
}

ts_runtime_stringMatchesAt(text, needle, position) {
    length := StrLen(needle)
    return !length || DllCall("msvcrt\memcmp", "Ptr", StrPtr(text) + position * 2,
        "Ptr", StrPtr(needle), "UPtr", length * 2, "CDecl Int") == 0
}

ts_runtime_stringHasNul(&text) {
    return DllCall("msvcrt\wcslen", "Ptr", StrPtr(text), "CDecl UPtr") != StrLen(text)
}

ts_runtime_stringIndexOf(&text, &needle, position, nulFree := unset) {
    length := StrLen(text)
    count := StrLen(needle)
    if !count
        return position + 1
    if count > length - position
        return 0
    if !IsSet(nulFree)
        nulFree := !ts_runtime_stringHasNul(&text) && !ts_runtime_stringHasNul(&needle)
    if nulFree
        return InStr(text, needle, true, position + 1)
    Loop length - count - position + 1 {
        offset := position + A_Index - 1
        if ts_runtime_stringMatchesAt(text, needle, offset)
            return offset + 1
    }
    return 0
}

`
