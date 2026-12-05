export const stringSplitRuntime = String.raw`ts_runtime_stringSplit(receiver, separator := unset, limit := unset, extra*) {
    text := ts_runtime_stringSource(receiver)
    count := IsSet(limit) && limit != ts_runtime_undefined() ? ts_runtime_int32(ts_runtime_toNumeric(limit)) & 0xFFFFFFFF : 0xFFFFFFFF
    if !IsSet(separator) || separator == ts_runtime_undefined()
        return count ? [text] : []
    if !(separator is String) {
        if separator is ts_runtime_RegExp
            return count ? ts_runtime_splitRegExp(text, separator, count) : []
        separator := ts_runtime_stringCoerce(separator)
    }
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

ts_runtime_splitRegExp(text, pattern, count) {
    splitter := ts_runtime_RegExp(pattern.Source, pattern.Flags, , pattern.Surrogate)
    splitter.Pattern := pattern.Sticky ? pattern.Pattern : "A" . pattern.Pattern
    splitter.Sticky := true
    length := StrLen(text)
    if !length
        return splitter.Exec(text) == ts_runtime_null() ? [text] : []
    parts := []
    start := 0
    position := 0
    unicode := splitter.Unicode || splitter.UnicodeSets
    while position < length {
        splitter.LastIndex := Float(position)
        match := splitter.Exec(text)
        if match == ts_runtime_null() || splitter.LastIndex == start {
            position := ts_runtime_advanceStringIndex(text, position, unicode)
            continue
        }
        parts.Push(SubStr(text, start + 1, position - start))
        if parts.Length == count
            return parts
        start := Integer(splitter.LastIndex)
        Loop match.Length - 1 {
            parts.Push(match[A_Index + 1])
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
    text := ts_runtime_stringSource(receiver)
    if !IsSet(search) || search == ts_runtime_undefined()
        return 0.0
    if !(search is ts_runtime_RegExp)
        search := ts_runtime_RegExp(ts_runtime_stringCoerce(search), "")
    saved := search.LastIndex
    search.LastIndex := 0.0
    try match := search.Exec(text)
    finally search.LastIndex := saved
    return match == ts_runtime_null() ? -1.0 : match.MatchIndex
}`

export const stringReplaceRuntime = String.raw`ts_runtime_stringReplace(receiver, search := unset, replacement := unset, extra*) {
    return ts_runtime_replaceMatches(false, receiver, search?, replacement?)
}

ts_runtime_stringReplaceAll(receiver, search := unset, replacement := unset, extra*) {
    return ts_runtime_replaceMatches(true, receiver, search?, replacement?)
}

ts_runtime_replaceMatches(all, receiver, search := unset, replacement := unset) {
    text := ts_runtime_stringSource(receiver)
    search := IsSet(search) ? search : ts_runtime_undefined()
    regexp := search is ts_runtime_RegExp
    if all && regexp && !search.Global
        throw TypeError("replaceAll requires a global RegExp")
    if !regexp
        search := ts_runtime_stringCoerce(search)
    replacement := IsSet(replacement) ? replacement : ts_runtime_undefined()
    callback := ts_runtime_typeOf(replacement) == "function"
    replacement := callback ? ts_runtime_bindReceiver(replacement, ts_runtime_undefined())
        : ts_runtime_stringCoerce(replacement)
    if regexp {
        matches := []
        if search.Global
            search.LastIndex := 0.0
        while (match := search.Exec(text)) != ts_runtime_null() {
            matches.Push(match)
            if !search.Global
                break
            if StrLen(match[1]) == 0
                search.LastIndex := Float(ts_runtime_advanceStringIndex(text, Integer(search.LastIndex),
                    search.Unicode || search.UnicodeSets))
        }
        result := ""
        start := 0
        for match in matches {
            position := Integer(match.MatchIndex)
            result .= SubStr(text, start + 1, position - start)
            result .= ts_runtime_replaceText(text, position, match, match.Groups, replacement, callback)
            start := position + StrLen(match[1])
        }
        return result . SubStr(text, start + 1)
    }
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

ts_runtime_replaceText(text, position, match, groups, replacement, callback) {
    if callback {
        args := match.Clone()
        args.Push(Float(position), text)
        if groups != ts_runtime_undefined()
            args.Push(groups)
        return ts_runtime_stringCoerce(replacement.Call(args*))
    }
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
                capture := groups.Get(name, ts_runtime_undefined())
                result .= capture == ts_runtime_undefined() ? "" : capture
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
