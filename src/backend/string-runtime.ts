export const stringCoercionRuntime = `ts_runtime_stringCoerce(value) {
    return ts_runtime_toString(ts_runtime_toPrimitive(value, "string"))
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

export const stringOperationsRuntime = String.raw`class ts_runtime_BoxedString {
    __New(value := unset, extra*) {
        this.Value := IsSet(value) ? ts_runtime_stringCoerce(value) : ""
    }

    ts_runtime_toStringMember() => this.Value

    ts_runtime_valueOfMember() => this.Value
}

ts_runtime_stringSource(value) {
    if Type(value) == "String"
        return value
    if value is ts_runtime_BoxedString
        return value.Value
    throw TypeError("Expected a String receiver")
}

ts_runtime_stringGet(value, key) {
    text := ts_runtime_stringSource(value)
    key := ts_runtime_propertyKey(key)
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

ts_runtime_stringInteger(value) {
    number := ts_runtime_toNumeric(value)
    if Type(number) != "Float"
        throw TypeError("String positions must convert to Number")
    if ts_runtime_numberIsNaN(number)
        return 0
    if !ts_runtime_numberIsFinite(number)
        return number
    return number < 0 ? Ceil(number) : Floor(number)
}

ts_runtime_stringRelativeIndex(index, length) {
    return index < 0 ? Max(length + index, 0) : Min(index, length)
}

ts_runtime_stringMethod(method, value, first := unset, second := unset, extra*) {
    text := ts_runtime_stringSource(value)
    length := StrLen(text)
    switch method {
    case "toString", "valueOf": return text
    case "trim": return ts_runtime_trimNumber(text)
    case "at", "charAt", "charCodeAt", "codePointAt":
        index := IsSet(first) ? ts_runtime_stringInteger(first) : 0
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
    case "slice", "substring":
        start := IsSet(first) ? ts_runtime_stringInteger(first) : 0
        finish := IsSet(second) && second != ts_runtime_undefined() ? ts_runtime_stringInteger(second) : length
        if method == "slice" {
            start := ts_runtime_stringRelativeIndex(start, length)
            finish := ts_runtime_stringRelativeIndex(finish, length)
        } else {
            start := Max(0, Min(start, length))
            finish := Max(0, Min(finish, length))
            if start > finish
                swap := start, start := finish, finish := swap
        }
        return start < finish ? SubStr(text, start + 1, finish - start) : ""
    case "indexOf", "includes", "startsWith", "endsWith":
        if method != "indexOf" && IsSet(first) && Type(first) == "ts_runtime_RegExp"
            throw TypeError("Expected a non-RegExp search argument")
        needle := IsSet(first) ? ts_runtime_stringCoerce(first) : "undefined"
        endSearch := method == "endsWith"
        position := IsSet(second) && (!endSearch || second != ts_runtime_undefined())
            ? ts_runtime_stringInteger(second) : (endSearch ? length : 0)
        position := Max(0, Min(position, length))
        needleLength := StrLen(needle)
        if method == "startsWith"
            return needleLength == 0 || needleLength <= length - position && SubStr(text, position + 1, needleLength) == needle
        if endSearch
            return needleLength == 0 || needleLength <= position && SubStr(text, position - needleLength + 1, needleLength) == needle
        index := needleLength == 0 ? position + 1 : position < length ? InStr(text, needle, true, position + 1) : 0
        return method == "includes" ? index != 0 : Float(index - 1)
    }
    throw Error("Unsupported String method", -1, method)
}`
