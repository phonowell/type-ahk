export const uriRuntime = `ts_runtime_uriIntrinsic(method) {
    static functions := Map()
    if !functions.Has(method)
        functions[method] := ts_runtime_IntrinsicFunction(method, 1.0, ts_runtime_uri.Bind(method))
    return functions[method]
}

ts_runtime_uri(method, value := unset, extra*) {
    text := ts_runtime_stringCoerce(value ?? ts_runtime_undefined())
    if method == "escape"
        return ts_runtime_legacyEscape(text)
    if method == "unescape"
        return ts_runtime_legacyUnescape(text)
    reserved := method == "encodeURI" || method == "decodeURI" ? ";/?:@&=+$,#" : ""
    return SubStr(method, 1, 6) == "encode" ? ts_runtime_uriEncode(text, reserved) : ts_runtime_uriDecode(text, reserved)
}

ts_runtime_legacyEscape(text) {
    result := ""
    Loop StrLen(text) {
        unit := NumGet(StrPtr(text), (A_Index - 1) * 2, "UShort")
        character := SubStr(text, A_Index, 1)
        if unit && InStr("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@*_+-./", character, true)
            result .= character
        else
            result .= unit < 256 ? Format("%{:02X}", unit) : Format("%u{:04X}", unit)
    }
    return result
}

ts_runtime_legacyUnescape(text) {
    result := ""
    index := 1
    length := StrLen(text)
    while index <= length {
        character := SubStr(text, index, 1)
        if character == "%" && RegExMatch(text, "\\G%(?:u([0-9A-Fa-f]{4})|([0-9A-Fa-f]{2}))", &escape, index) {
            result .= Chr(Integer("0x" . (escape[1] != "" ? escape[1] : escape[2])))
            index += escape.Len(0)
        } else {
            result .= character
            index++
        }
    }
    return result
}

ts_runtime_uriEncode(text, reserved) {
    bytes := Buffer(5)
    ascii := "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_.!~*'()" . reserved
    result := ""
    index := 1
    while index <= StrLen(text) {
        start := index
        code := NumGet(StrPtr(text), (index - 1) * 2, "UShort")
        index++
        if code >= 0xD800 && code <= 0xDBFF {
            if index > StrLen(text)
                throw ts_runtime_URIError("Unpaired high surrogate")
            trail := NumGet(StrPtr(text), (index - 1) * 2, "UShort")
            if trail < 0xDC00 || trail > 0xDFFF
                throw ts_runtime_URIError("Unpaired high surrogate")
            index++
        } else if code >= 0xDC00 && code <= 0xDFFF {
            throw ts_runtime_URIError("Unpaired low surrogate")
        }
        character := SubStr(text, start, index - start)
        if code > 0 && code < 128 && InStr(ascii, character, true) {
            result .= character
        } else if !code {
            result .= "%00"
        } else {
            length := StrPut(character, bytes, "UTF-8") - 1
            Loop length
                result .= Format("%{:02X}", NumGet(bytes, A_Index - 1, "UChar"))
        }
    }
    return result
}

ts_runtime_uriDecode(text, reserved) {
    ; Validate a complete four-byte scalar before bypassing the general scanner.
    static bytes := ts_runtime_uriPairs(true)
    if StrLen(text) == 12 && (a := bytes.Get(SubStr(text, 1, 3), 0)) >= 240 && a <= 244
        && ((b := bytes.Get(SubStr(text, 4, 3), 0)) & 192) == 128
        && ((c := bytes.Get(SubStr(text, 7, 3), 0)) & 192) == 128
        && ((d := bytes.Get(SubStr(text, 10, 3), 0)) & 192) == 128 {
        scalar := ((a & 7) << 18) | ((b & 63) << 12) | ((c & 63) << 6) | (d & 63)
        if scalar >= 65536 && scalar <= 0x10ffff
            return Chr(scalar)
    }
    result := ""
    index := 1
    while index <= StrLen(text) {
        character := SubStr(text, index, 1)
        if character != "%" {
            result .= character
            index++
            continue
        }
        first := ts_runtime_uriByte(text, index)
        if first < 0x80 {
            character := Chr(first)
            result .= first && InStr(reserved, character, true) ? SubStr(text, index, 3) : character
            index += 3
            continue
        }
        if first >= 0xC2 && first <= 0xDF
            length := 2, code := first & 0x1F, minimum := 0x80
        else if first >= 0xE0 && first <= 0xEF
            length := 3, code := first & 0x0F, minimum := 0x800
        else if first >= 0xF0 && first <= 0xF4
            length := 4, code := first & 0x07, minimum := 0x10000
        else
            throw ts_runtime_URIError("Invalid UTF-8 leading byte")
        Loop length - 1 {
            follow := ts_runtime_uriByte(text, index + A_Index * 3)
            if (follow & 0xC0) != 0x80
                throw ts_runtime_URIError("Invalid UTF-8 continuation byte")
            code := (code << 6) | (follow & 0x3F)
        }
        if code < minimum || code > 0x10FFFF || (code >= 0xD800 && code <= 0xDFFF)
            throw ts_runtime_URIError("Invalid UTF-8 code point")
        result .= Chr(code)
        index += length * 3
    }
    return result
}

ts_runtime_uriPairs(escaped := false) {
    pairs := Map()
    Loop 256
        pairs[(escaped ? "%" : "") . Format("{:02X}", A_Index - 1)] := A_Index - 1
    return pairs
}

ts_runtime_uriByte(text, index) {
    ; Read ASCII digits directly so an isolated surrogate cannot cause a PCRE error.
    if index + 2 > StrLen(text) || NumGet(StrPtr(text), (index - 1) * 2, "UShort") != 37
        throw ts_runtime_URIError("Malformed URI escape")
    static pairs := ts_runtime_uriPairs()
    if pairs.Has(pair := SubStr(text, index + 1, 2))
        return pairs[pair]
    byte := 0
    Loop 2 {
        unit := NumGet(StrPtr(text), (index + A_Index - 1) * 2, "UShort")
        if unit >= 48 && unit <= 57
            digit := unit - 48
        else if (unit | 32) >= 97 && (unit | 32) <= 102
            digit := (unit | 32) - 87
        else
            throw ts_runtime_URIError("Malformed URI escape")
        byte := (byte << 4) | digit
    }
    return byte
}`
