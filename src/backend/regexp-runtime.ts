export const regexpRuntime = `class ts_runtime_RegExp {
    ts_runtime_intrinsicPrototype() => ts_runtime_regexpIntrinsic()["prototype"]

    __New(source, flags, chunks := unset, surrogate := 0) {
        this.Source := source
        this.Flags := flags
        this.LastIndex := Float(0)
        this.Global := InStr(flags, "g") > 0
        this.IgnoreCase := InStr(flags, "i") > 0
        this.Multiline := InStr(flags, "m") > 0
        this.DotAll := InStr(flags, "s") > 0
        this.Sticky := InStr(flags, "y") > 0
        this.Unicode := InStr(flags, "u") > 0
        this.UnicodeSets := InStr(flags, "v") > 0
        this.HasIndices := InStr(flags, "d") > 0
        this.Surrogate := surrogate
        options := (this.IgnoreCase ? "i" : "") . (this.Multiline ? "m" : "D") . (this.DotAll ? "s" : "")
        options .= this.Sticky ? "A" : ""
        this.Pattern := options . ")"
        if IsSet(chunks) {
            for chunk in chunks
                this.Pattern .= chunk
        } else
            this.Pattern .= source
    }

    Exec(input) {
        stateful := this.Global || this.Sticky
        start := stateful ? Max(0, Min(9007199254740991, ts_runtime_toInteger(this.LastIndex))) + 1 : 1
        length := StrLen(input)
        if (this.Unicode || this.UnicodeSets) && start > 1 && start <= length {
            low := NumGet(StrPtr(input), (start - 1) * 2, "UShort")
            high := NumGet(StrPtr(input), (start - 2) * 2, "UShort")
            if low >= 0xDC00 && low <= 0xDFFF && high >= 0xD800 && high <= 0xDBFF
                start -= 1
        }
        position := this.Surrogate ? this.FindSurrogate(input, start)
            : start <= length + 1 ? RegExMatch(input, this.Pattern, &match, start) : 0
        if !position {
            if stateful
                this.LastIndex := Float(0)
            return ts_runtime_null()
        }
        if stateful
            this.LastIndex := Float(position - 1 + (this.Surrogate ? 1 : match.Len))
        captures := []
        groups := ts_runtime_undefined()
        indices := this.HasIndices ? [] : ts_runtime_undefined()
        namedIndices := ts_runtime_undefined()
        if this.Surrogate {
            captures.Push(SubStr(input, position, 1))
            if this.HasIndices
                indices.Push([Float(position - 1), Float(position)])
            return this.Result(captures, input, position, groups, indices, namedIndices)
        }
        Loop match.Count + 1 {
            index := A_Index - 1
            offset := match.Pos(index)
            value := offset ? match[index] : ts_runtime_undefined()
            captures.Push(value)
            if this.HasIndices {
                pair := offset ? [Float(offset - 1), Float(offset - 1 + match.Len(index))] : ts_runtime_undefined()
                indices.Push(pair)
            }
            if captureName := match.Name(index) {
                if groups == ts_runtime_undefined()
                    groups := Map()
                groups[captureName] := value
                if this.HasIndices {
                    if namedIndices == ts_runtime_undefined()
                        namedIndices := Map()
                    namedIndices[captureName] := pair
                }
            }
        }
        return this.Result(captures, input, position, groups, indices, namedIndices)
    }

    Result(captures, input, position, groups, indices, namedIndices) {
        captures.DefineProp("MatchIndex", {Value: Float(position - 1)})
        captures.DefineProp("Input", {Value: input})
        captures.DefineProp("Groups", {Value: groups})
        if this.HasIndices
            indices.DefineProp("Groups", {Value: namedIndices})
        captures.DefineProp("Indices", {Value: indices})
        return captures
    }

    FindSurrogate(input, start) {
        length := StrLen(input)
        high := this.Surrogate <= 0xDBFF
        Loop Max(0, this.Sticky ? Min(1, length - start + 1) : length - start + 1) {
            index := start + A_Index - 1
            if NumGet(StrPtr(input), (index - 1) * 2, "UShort") != this.Surrogate
                continue
            if high && index < length {
                next := NumGet(StrPtr(input), index * 2, "UShort")
                if next >= 0xDC00 && next <= 0xDFFF
                    continue
            } else if !high && index > 1 {
                previous := NumGet(StrPtr(input), (index - 2) * 2, "UShort")
                if previous >= 0xD800 && previous <= 0xDBFF
                    continue
            }
            return index
        }
        return 0
    }

    Test(input) {
        return !(this.Exec(input) == ts_runtime_null())
    }
}`

export const regexpMatchRuntime = `ts_runtime_regexpMatch(receiver, pattern, extra*) {
    input := ts_runtime_stringSource(receiver)
    if !pattern.Global
        return pattern.Exec(input)
    matches := []
    pattern.LastIndex := Float(0)
    while (result := pattern.Exec(input)) != ts_runtime_null() {
        matched := result[1]
        matches.Push(matched)
        if StrLen(matched)
            continue
        next := Integer(pattern.LastIndex)
        if (pattern.Unicode || pattern.UnicodeSets) && next + 1 < StrLen(input) {
            first := NumGet(StrPtr(input), next * 2, "UShort")
            second := NumGet(StrPtr(input), (next + 1) * 2, "UShort")
            if first >= 0xD800 && first <= 0xDBFF && second >= 0xDC00 && second <= 0xDFFF
                next += 1
        }
        pattern.LastIndex := Float(next + 1)
    }
    if !matches.Length
        return ts_runtime_null()
    undefined := ts_runtime_undefined()
    matches.DefineProp("MatchIndex", {Value: undefined})
    matches.DefineProp("Input", {Value: undefined})
    matches.DefineProp("Groups", {Value: undefined})
    matches.DefineProp("Indices", {Value: undefined})
    return matches
}`

export const regexpMatchAllRuntime = `ts_runtime_regexpMatchAll(receiver, pattern, extra*) {
    if !(pattern is ts_runtime_RegExp) || !pattern.Global
        throw TypeError("String.matchAll requires a global regular expression")
    text := ts_runtime_stringSource(receiver)
    matcher := ts_runtime_RegExp(pattern.Source, pattern.Flags, [], pattern.Surrogate)
    matcher.Pattern := pattern.Pattern
    matcher.LastIndex := Max(0, Min(9007199254740991, ts_runtime_toInteger(pattern.LastIndex)))
    return ts_runtime_RegExpStringIterator(matcher, text)
}

class ts_runtime_RegExpStringIterator {
    __New(matcher, text) {
        this.Matcher := matcher
        this.Text := text
        this.Complete := false
    }

    Next(*) {
        if !this.Complete {
            matcher := this.Matcher
            result := matcher.Exec(this.Text)
            if result != ts_runtime_null() {
                if !StrLen(result[1])
                    matcher.LastIndex := Float(ts_runtime_advanceStringIndex(this.Text, Integer(matcher.LastIndex),
                        matcher.Unicode || matcher.UnicodeSets))
                return Map("done", false, "value", result)
            }
        }
        return this.Close()
    }

    Close(*) {
        this.Complete := true
        return Map("done", true, "value", ts_runtime_undefined())
    }

    ts_runtime_symbol_iterator() => this
}`
