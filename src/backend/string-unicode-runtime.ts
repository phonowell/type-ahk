export const stringUnicodeRuntime = String.raw`ts_runtime_stringUnicode(method, receiver, form := unset, extra*) {
    text := ts_runtime_stringSource(receiver)
    if method == "trimStart" || method == "trimEnd"
        return ts_runtime_trimNumber(text, method != "trimEnd", method != "trimStart")
    mode := 0
    if method == "normalize" {
        form := IsSet(form) && form != ts_runtime_undefined() ? ts_runtime_stringCoerce(form) : "NFC"
        switch form, true {
        case "NFC": mode := 1
        case "NFD": mode := 2
        case "NFKC": mode := 5
        case "NFKD": mode := 6
        default: throw ts_runtime_RangeError("Invalid Unicode normalization form")
        }
    }
    length := StrLen(text)
    index := 0
    start := 0
    result := ""
    while index < length {
        code := NumGet(StrPtr(text), index * 2, "UShort")
        if code >= 0xD800 && code <= 0xDFFF {
            next := index + 1 < length ? NumGet(StrPtr(text), (index + 1) * 2, "UShort") : 0
            if code <= 0xDBFF && next >= 0xDC00 && next <= 0xDFFF {
                index += 2
                continue
            }
            if method == "isWellFormed"
                return false
            span := SubStr(text, start + 1, index - start)
            result .= mode ? ts_runtime_normalizeSpan(span, mode) . SubStr(text, index + 1, 1) : span . Chr(0xFFFD)
            start := index + 1
        }
        index++
    }
    if method == "isWellFormed"
        return true
    span := SubStr(text, start + 1)
    return result . (mode ? ts_runtime_normalizeSpan(span, mode) : span)
}

ts_runtime_normalizeSpan(text, mode) {
    length := StrLen(text)
    if !length
        return text
    normalizer := "Normaliz\NormalizeString"
    capacity := DllCall(normalizer, "Int", mode, "Ptr", StrPtr(text), "Int", length, "Ptr", 0, "Int", 0, "Int")
    while capacity > 0 {
        output := Buffer(capacity * 2)
        count := DllCall(normalizer, "Int", mode, "Ptr", StrPtr(text), "Int", length,
            "Ptr", output, "Int", capacity, "Int")
        if count > 0
            return StrGet(output, count, "UTF-16")
        if count >= -capacity
            break
        capacity := -count
    }
    throw Error("Windows Unicode normalization failed")
}`
