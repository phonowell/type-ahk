export const stringSplitRuntime = String.raw`ts_runtime_stringSplit(receiver, separator := unset, limit := unset, extra*) {
    separator := separator ?? ts_runtime_undefined()
    limit := limit ?? ts_runtime_undefined()
    callback := ts_runtime_stringPatternMethod(receiver, separator, "split")
    if !ts_runtime_isNullish(callback)
        return ts_runtime_dynamicInvoke(callback, separator, receiver, limit)
    text := ts_runtime_stringCoerce(receiver)
    count := ts_runtime_splitLimit(limit)
    if separator == ts_runtime_undefined()
        return count ? [text] : []
    separator := ts_runtime_stringCoerce(separator)
    if !count
        return []
    length := StrLen(text)
    width := StrLen(separator)
    if !width {
        parts := []
        Loop Min(length, count)
            parts.Push(SubStr(text, A_Index, 1))
        return parts
    }
    if !length
        return [text]
    nulFree := !ts_runtime_stringHasNul(&text) && !ts_runtime_stringHasNul(&separator)
    if nulFree && count > length
        return StrSplit(text, width == 1 ? separator : [separator])
    start := 0
    parts := []
    while (found := ts_runtime_stringIndexOf(&text, &separator, start, nulFree)) {
        parts.Push(SubStr(text, start + 1, found - 1 - start))
        if parts.Length == count
            return parts
        start := found - 1 + width
    }
    parts.Push(SubStr(text, start + 1))
    return parts
}

ts_runtime_splitLimit(limit) {
    return limit == ts_runtime_undefined() ? 0xFFFFFFFF : ts_runtime_int32(ts_runtime_toInteger(limit)) & 0xFFFFFFFF
}

ts_runtime_regexpSplit(pattern, value := unset, limit := unset, *) {
    if !ts_runtime_isObjectValue(pattern)
        throw TypeError("RegExp splitting requires an object receiver")
    text := ts_runtime_stringCoerce(value ?? ts_runtime_undefined())
    constructor := ts_runtime_regexpSpeciesConstructor(pattern)
    flags := ts_runtime_stringCoerce(ts_runtime_dynamicRead(pattern, "flags"))
    unicode := InStr(flags, "u", true) || InStr(flags, "v", true)
    splitter := ts_runtime_construct(constructor, pattern, InStr(flags, "y", true) ? flags : flags . "y")
    count := ts_runtime_splitLimit(limit ?? ts_runtime_undefined())
    if !count
        return []
    length := StrLen(text)
    if !length
        return ts_runtime_regexpExecResult(splitter, text) == ts_runtime_null() ? [text] : []
    parts := []
    start := 0
    position := 0
    while position < length {
        ts_runtime_dynamicWrite(splitter, "lastIndex", Float(position))
        match := ts_runtime_regexpExecResult(splitter, text)
        end := match == ts_runtime_null() ? start : Min(length, ts_runtime_regexpLastIndex(splitter))
        if end == start {
            position := ts_runtime_advanceStringIndex(text, position, unicode)
            continue
        }
        parts.Push(SubStr(text, start + 1, position - start))
        if parts.Length == count
            return parts
        start := end
        Loop Max(0, ts_runtime_arrayLikeLength(match) - 1) {
            parts.Push(ts_runtime_arrayLikeGet(match, A_Index))
            if parts.Length == count
                return parts
        }
        position := start
    }
    parts.Push(SubStr(text, start + 1))
    return parts
}`

export const advanceStringIndexRuntime = String.raw`ts_runtime_advanceStringIndex(text, position, unicode) {
    if unicode && position + 1 < StrLen(text) {
        first := NumGet(StrPtr(text), position * 2, "UShort")
        second := NumGet(StrPtr(text), (position + 1) * 2, "UShort")
        if first >= 0xD800 && first <= 0xDBFF && second >= 0xDC00 && second <= 0xDFFF
            return position + 2
    }
    return position + 1
}`

export const stringSearchRuntime = String.raw`ts_runtime_stringSearch(receiver, search := unset, extra*) {
    search := search ?? ts_runtime_undefined()
    callback := ts_runtime_stringPatternMethod(receiver, search, "search")
    if !ts_runtime_isNullish(callback)
        return ts_runtime_dynamicInvoke(callback, search, receiver)
    text := ts_runtime_stringCoerce(receiver)
    pattern := ts_runtime_regexpConstruct(search)
    callback := ts_runtime_dynamicRead(pattern, ts_runtime_wellKnownSymbol("search"))
    return ts_runtime_dynamicInvoke(callback, pattern, text)
}

ts_runtime_regexpSearch(pattern, value := unset, *) {
    if !ts_runtime_isObjectValue(pattern)
        throw TypeError("RegExp searching requires an object receiver")
    text := ts_runtime_stringCoerce(value ?? ts_runtime_undefined())
    previous := ts_runtime_dynamicRead(pattern, "lastIndex")
    if !ts_runtime_sameValue(previous, 0.0)
        ts_runtime_dynamicWrite(pattern, "lastIndex", 0.0)
    match := ts_runtime_regexpExecResult(pattern, text)
    if !ts_runtime_sameValue(ts_runtime_dynamicRead(pattern, "lastIndex"), previous)
        ts_runtime_dynamicWrite(pattern, "lastIndex", previous)
    return match == ts_runtime_null() ? -1.0 : ts_runtime_dynamicRead(match, "index")
}`

export const stringReplaceRuntime = String.raw`ts_runtime_stringReplace(receiver, search := unset, replacement := unset, extra*) {
    return ts_runtime_replaceMatches(false, receiver, search?, replacement?)
}

ts_runtime_stringReplaceAll(receiver, search := unset, replacement := unset, extra*) {
    return ts_runtime_replaceMatches(true, receiver, search?, replacement?)
}

ts_runtime_replaceMatches(all, receiver, search := unset, replacement := unset) {
    search := search ?? ts_runtime_undefined()
    replacement := replacement ?? ts_runtime_undefined()
    if !all && receiver is String && StrLen(receiver) == 1 && replacement is String
        && !InStr(replacement, "$") && !ts_runtime_stringHasNul(&replacement)
        && Type(search) == "ts_runtime_RegExp" && search.Global && search.CharacterSet
        && search.CharacterSet[2] == 1 && search.CharacterSet.Length == 8
        && !search.CharacterSet[7] && !search.HasOwnProp("IndexLocked") && ts_runtime_regexpStandardFlags(search) {
        prototype := search.ts_runtime_intrinsicPrototype()
        if prototype.Get(ts_runtime_wellKnownSymbol("replace"), false) == prototype.OriginalReplace
            && prototype.Get("exec", false) == ts_runtime_regexpBuiltinExec() {
            search.LastIndex := 0.0
            return ts_runtime_RegExp_FindCharacterSet(search, receiver, 1, 1, &width) ? replacement : receiver
        }
    }
    method := ts_runtime_stringPatternMethod(receiver, search, "replace", all)
    if !ts_runtime_isNullish(method)
        return ts_runtime_dynamicInvoke(method, search, receiver, replacement)
    text := ts_runtime_stringCoerce(receiver)
    search := ts_runtime_stringCoerce(search)
    callback := ts_runtime_typeOf(replacement) == "function"
    replacement := callback ? ts_runtime_bindReceiver(replacement, ts_runtime_undefined())
        : ts_runtime_stringCoerce(replacement)
    result := ""
    start := 0
    next := 0
    width := StrLen(search)
    length := StrLen(text)
    nulFree := !width || !ts_runtime_stringHasNul(&text) && !ts_runtime_stringHasNul(&search)
    while next <= length && (found := ts_runtime_stringIndexOf(&text, &search, next, nulFree)) {
        position := found - 1
        result .= SubStr(text, start + 1, position - start)
        result .= ts_runtime_replaceText(text, position, [search], ts_runtime_undefined(), replacement, callback)
        start := position + width
        if !all
            break
        next := position + Max(1, width)
    }
    return result . SubStr(text, start + 1)
}

ts_runtime_regexpReplace(pattern, value := unset, replacement := unset, *) {
    if !ts_runtime_isObjectValue(pattern)
        throw TypeError("RegExp replacement requires an object receiver")
    text := ts_runtime_stringCoerce(value ?? ts_runtime_undefined())
    replacement := replacement ?? ts_runtime_undefined()
    callback := ts_runtime_typeOf(replacement) == "function"
    replacement := callback ? ts_runtime_bindReceiver(replacement, ts_runtime_undefined())
        : ts_runtime_stringCoerce(replacement)
    flags := ts_runtime_stringCoerce(ts_runtime_dynamicRead(pattern, "flags"))
    globalMatch := InStr(flags, "g", true)
    unicode := InStr(flags, "u", true) || InStr(flags, "v", true)
    if globalMatch
        ts_runtime_dynamicWrite(pattern, "lastIndex", 0.0)
    matches := []
    while (match := ts_runtime_regexpExecResult(pattern, text)) != ts_runtime_null() {
        matches.Push(match)
        if !globalMatch
            break
        if !StrLen(ts_runtime_stringCoerce(ts_runtime_arrayLikeGet(match, 0))) {
            next := ts_runtime_advanceStringIndex(text, ts_runtime_regexpLastIndex(pattern), unicode)
            ts_runtime_dynamicWrite(pattern, "lastIndex", Float(next))
        }
    }
    result := ""
    start := 0
    for match in matches {
        count := Max(0, ts_runtime_arrayLikeLength(match) - 1)
        matched := ts_runtime_stringCoerce(ts_runtime_arrayLikeGet(match, 0))
        position := Max(0, Min(StrLen(text), ts_runtime_toInteger(ts_runtime_dynamicRead(match, "index"))))
        captures := [matched]
        Loop count {
            capture := ts_runtime_arrayLikeGet(match, A_Index)
            captures.Push(capture == ts_runtime_undefined() ? capture : ts_runtime_stringCoerce(capture))
        }
        groups := ts_runtime_dynamicRead(match, "groups")
        substitution := ts_runtime_replaceText(text, position, captures, groups, replacement, callback)
        if position >= start {
            result .= SubStr(text, start + 1, position - start) . substitution
            start := position + StrLen(matched)
        }
    }
    return result . SubStr(text, start + 1)
}

ts_runtime_replaceText(text, position, match, groups, replacement, callback) {
    if callback {
        args := match.Clone()
        args.Push(Float(position), text)
        if groups != ts_runtime_undefined()
            args.Push(groups)
        return ts_runtime_stringCoerce(replacement.Call(args*))
    }
    if groups != ts_runtime_undefined()
        groups := ts_runtime_arrayLike(groups)
    result := ""
    index := 1
    while index <= StrLen(replacement) {
        character := SubStr(replacement, index++, 1)
        if character != "$" {
            result .= character
            continue
        }
        token := SubStr(replacement, index, 1)
        switch token {
        case "$": result .= "$", index++
        case "&": result .= match[1], index++
        case Chr(96): result .= SubStr(text, 1, position), index++
        case "'": result .= SubStr(text, position + StrLen(match[1]) + 1), index++
        default:
            if token == "<" && groups != ts_runtime_undefined() && (close := InStr(replacement, ">", true, index + 1)) {
                name := SubStr(replacement, index + 1, close - index - 1)
                capture := ts_runtime_dynamicRead(groups, name)
                result .= capture == ts_runtime_undefined() ? "" : ts_runtime_stringCoerce(capture)
                index := close + 1
                continue
            }
            if match.Length > 1 && RegExMatch(SubStr(replacement, index, 2), "^\d{1,2}", &digits) {
                count := StrLen(digits[0])
                capture := Integer(digits[0])
                if count == 2 && (capture == 0 || capture >= match.Length)
                    count := 1, capture := Integer(SubStr(digits[0], 1, 1))
                if capture > 0 && capture < match.Length {
                    value := match[capture + 1]
                    result .= value == ts_runtime_undefined() ? "" : value
                    index += count
                    continue
                }
            }
            result .= "$"
        }
    }
    return result
}`
