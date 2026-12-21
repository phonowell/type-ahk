import { regexpMatcherRuntime } from './regexp-matcher-runtime.js'

export const regexpRuntime = `${regexpMatcherRuntime}

ts_runtime_lineTerminator(unit) => unit == 10 || unit == 13 || unit == 0x2028 || unit == 0x2029

class ts_runtime_RegExp {
    ts_runtime_intrinsicPrototype() => ts_runtime_regexpIntrinsic()["prototype"]

    __New(source, flags, chunks := unset, surrogate := 0, characterSet := false, captureNames := false, matcher := false) {
        this.Matcher := matcher
        this.Source := source
        this.Flags := flags
        this.IndexValue := 0.0
        this.Global := InStr(flags, "g") > 0
        this.IgnoreCase := InStr(flags, "i") > 0
        this.Multiline := InStr(flags, "m") > 0
        this.DotAll := InStr(flags, "s") > 0
        this.Sticky := InStr(flags, "y") > 0
        this.Unicode := InStr(flags, "u") > 0
        this.UnicodeSets := InStr(flags, "v") > 0
        this.HasIndices := InStr(flags, "d") > 0
        this.Surrogate := surrogate
        this.CharacterSet := characterSet
        this.CharacterTable := false
        this.CaptureNames := captureNames
        options := (this.IgnoreCase ? "i" : "") . (this.Multiline ? "m" : "D") . (this.DotAll ? "s" : "")
        options .= this.Sticky ? "A" : ""
        this.Pattern := options . ")"
        if IsSet(chunks) {
            for chunk in chunks
                this.Pattern .= chunk
        } else
            this.Pattern .= source
    }

    LastIndex {
        get => this.IndexValue
        set {
            if this.HasOwnProp("IndexLocked")
                throw TypeError("Cannot assign to a read-only RegExp lastIndex")
            return this.IndexValue := value
        }
    }

    CopyPattern(pattern) {
        for member in ["Source", "Flags", "Global", "IgnoreCase", "Multiline", "DotAll", "Sticky",
            "Unicode", "UnicodeSets", "HasIndices", "Surrogate", "Pattern", "CharacterSet", "CharacterTable", "CaptureNames", "Matcher"]
            this.%member% := pattern.%member%
    }

    OwnProperties(create := false) {
        if this.HasOwnProp("PropertyState")
            return this.PropertyState
        return create ? (this.PropertyState := ts_runtime_RecordMap()) : false
    }

    ReadProperty(key, receiver) {
        if ObjHasOwnProp(this, "ts_runtime_prototypeOverride")
            return ts_runtime_overriddenProperty(this, key, receiver)
        if key == "lastIndex"
            return this.LastIndex
        state := this.OwnProperties()
        if state && state.HasOwnKey(key)
            return state.ReadOwn(key, receiver)
        member := ts_runtime_classKey(key)
        descriptor := ts_runtime_classDescriptor(this, member)
        if !descriptor
            return this.ts_runtime_intrinsicPrototype().ReadProperty(key, receiver)
        if descriptor.HasOwnProp("Call")
            return ts_runtime_methodFunction(descriptor.Owner, descriptor.Call)
        if descriptor.HasOwnProp("Get")
            return descriptor.Get.Call(receiver)
        if descriptor.HasOwnProp("Value")
            return descriptor.Value
        return ts_runtime_undefined()
    }

    OwnDescriptor(key) {
        if key == "lastIndex"
            return ts_runtime_dataDescriptor(this.LastIndex, !this.HasOwnProp("IndexLocked"), false, false)
        state := this.OwnProperties()
        return state ? state.OwnDescriptor(key) : false
    }

    DefineProperty(key, changes) {
        state := this.OwnProperties()
        descriptor := ts_runtime_mergeDescriptor(this.OwnDescriptor(key), changes, !state || state.Extensible)
        if !descriptor
            return false
        if key == "lastIndex" {
            this.IndexValue := descriptor["value"]
            if !descriptor["writable"]
                this.IndexLocked := true
        } else
            this.OwnProperties(true).StoreDescriptor(key, descriptor)
        return true
    }

    TrySet(key, value, receiver) {
        if ObjHasOwnProp(this, "ts_runtime_prototypeOverride")
            return ts_runtime_setOverriddenProperty(this, key, value, receiver)
        if key == "lastIndex" {
            if this.HasOwnProp("IndexLocked")
                return false
            if receiver != this
                return ts_runtime_reflectSetOther(receiver, key, value)
            this.LastIndex := value
            return true
        }
        state := this.OwnProperties()
        owner := state && state.HasOwnKey(key) ? state : this.ts_runtime_intrinsicPrototype().FindOwner(key)
        if owner {
            descriptor := ts_runtime_ownPropertyDescriptor(owner, key)
            if descriptor && descriptor.Has("set") {
                setter := descriptor["set"]
                if setter == ts_runtime_undefined()
                    return false
                ts_runtime_callWithReceiver(setter, receiver, value)
                return true
            }
            if descriptor && !descriptor["writable"]
                return false
        }
        if receiver != this
            return ts_runtime_reflectSetOther(receiver, key, value)
        if state && !state.Extensible && !state.HasOwnKey(key)
            return false
        this.OwnProperties(true).SetData(key, value)
        return true
    }

    DeleteProperty(key) {
        if key == "lastIndex"
            return false
        state := this.OwnProperties()
        if state && state.HasOwnKey(key) {
            if state.Attributes.Has(key) && !state.Attributes[key].Configurable
                return false
            state.Delete(key)
        }
        return true
    }

    Exec(input, booleanOnly := false) {
        stateful := this.Global || this.Sticky
        index := ts_runtime_toInteger(this.LastIndex)
        start := stateful ? Max(0, Min(9007199254740991, index)) + 1 : 1
        length := StrLen(input)
        if (this.Unicode || this.UnicodeSets) && start > 1 && start <= length {
            low := NumGet(StrPtr(input), (start - 1) * 2, "UShort")
            high := NumGet(StrPtr(input), (start - 2) * 2, "UShort")
            if low >= 0xDC00 && low <= 0xDFFF && high >= 0xD800 && high <= 0xDBFF
                start -= 1
        }
        if this.Matcher {
            match := ts_runtime_DirectionalMatch(this, input)
            position := match.Find(start)
            width := position ? match.Len() : 0
        } else if this.CharacterSet
            position := this.FindCharacterSet(input, start, length, &width)
        else if this.Surrogate {
            position := this.FindSurrogate(input, start)
            width := 1
        } else {
            subject := this.MatchSubject(input, length)
            position := start <= length + 1 ? RegExMatch(subject, this.Pattern, &match, start) : 0
            width := position ? match.Len : 0
        }
        if !position {
            if stateful
                this.LastIndex := Float(0)
            return booleanOnly ? false : ts_runtime_null()
        }
        if stateful
            this.LastIndex := Float(position - 1 + width)
        if booleanOnly
            return true
        captures := []
        groups := ts_runtime_undefined()
        indices := this.HasIndices ? [] : ts_runtime_undefined()
        namedIndices := ts_runtime_undefined()
        if this.Surrogate || this.CharacterSet {
            captures.Push(width ? SubStr(input, position, width) : "")
            if this.HasIndices
                indices.Push([Float(position - 1), Float(position - 1 + width)])
            return this.Result(captures, input, position, groups, indices, namedIndices)
        }
        Loop match.Count + 1 {
            index := A_Index - 1
            offset := match.Pos(index)
            value := offset ? SubStr(input, offset, match.Len(index)) : ts_runtime_undefined()
            captures.Push(value)
            if this.HasIndices {
                pair := offset ? [Float(offset - 1), Float(offset - 1 + match.Len(index))] : ts_runtime_undefined()
                indices.Push(pair)
            }
            if captureName := match.Name(index) {
                if this.CaptureNames
                    captureName := this.CaptureNames[Integer(SubStr(captureName, 3))]
                if groups == ts_runtime_undefined()
                    groups := ts_runtime_objectCreate(ts_runtime_null())
                if offset || !groups.HasOwnKey(captureName)
                    groups.SetData(captureName, value)
                if this.HasIndices {
                    if namedIndices == ts_runtime_undefined()
                        namedIndices := ts_runtime_objectCreate(ts_runtime_null())
                    if offset || !namedIndices.HasOwnKey(captureName)
                        namedIndices.SetData(captureName, pair)
                }
            }
        }
        return this.Result(captures, input, position, groups, indices, namedIndices)
    }

    FindSequences(input, start, length, &width) {
        width := 0
        if start != 1 || !length
            return 0
        plan := this.CharacterSet
        if plan.Length == 9 {
            words := Map(), sizes := Map()
            for chunk in plan[9] {
                for word in StrSplit(chunk, "|") {
                    words[word] := true
                    sizes[StrLen(word)] := true
                }
            }
            plan.Push(words, sizes)
        }
        if !this.CharacterTable
            this.CharacterTable := ts_runtime_regexpCharacterTable(plan[1], true)
        reachable := Buffer(length + 1, 0)
        NumPut("UChar", 1, reachable)
        Loop length {
            offset := A_Index - 1
            if !NumGet(reachable, offset, "UChar")
                continue
            point := Ord(SubStr(input, offset + 1, 2))
            if NumGet(this.CharacterTable, point >> 3, "UChar") & (1 << (point & 7))
                NumPut("UChar", 1, reachable, offset + (point > 65535 ? 2 : 1))
            for size in plan[11] {
                if offset + size <= length && plan[10].Has(SubStr(input, offset + 1, size))
                    NumPut("UChar", 1, reachable, offset + size)
            }
        }
        width := NumGet(reachable, length, "UChar") ? length : 0
        return width ? 1 : 0
    }

    FindCharacterSet(input, start, length, &width) {
        plan := this.CharacterSet
        if plan.Length >= 9 && plan[9] is Array
            return this.FindSequences(input, start, length, &width)
        minimum := plan[2], maximum := plan[3]
        greedy := plan[4], atStart := plan[5], atEnd := plan[6]
        unicode := this.Unicode || this.UnicodeSets
        if plan.Length >= 7 && plan[7] && start == 1 {
            width := 0
            return 1
        }
        if start > length + 1 || (atStart && !this.Multiline && start != 1)
            return 0
        if plan.Length >= 8 && plan[8] != "" && !this.Multiline && !this.Sticky && length - start > 1024 {
            if plan.Length == 8 {
                units := ""
                Loop StrLen(plan[8]) // 6
                    units .= Chr(Integer("0x" . SubStr(plan[8], 6 * A_Index - 5, 6)))
                plan.Push(units)
            }
            ; wcspbrk stops at NUL. Resume after each embedded NUL since it
            ; cannot belong to the nonzero BMP search set.
            subject := StrPtr(input)
            offset := start - 1
            while offset < length {
                pointer := subject + offset * 2
                found := DllCall("ucrtbase\\wcspbrk", "Ptr", pointer, "WStr", plan[9], "CDecl Ptr")
                if found {
                    width := 1
                    return atStart ? 0 : (found - subject) // 2 + 1
                }
                offset += DllCall("ucrtbase\\wcslen", "Ptr", pointer, "CDecl UPtr") + 1
            }
            width := length
            return atStart ? 1 : 0
        }
        if !this.CharacterTable
            this.CharacterTable := ts_runtime_regexpCharacterTable(plan[1], unicode)
        table := this.CharacterTable.Ptr
        subject := StrPtr(input)
        offset := start - 1
        candidate := offset
        count := 0
        pinned := atStart || this.Sticky
        Loop {
            if offset == length || (count >= minimum && (!greedy || count == maximum) && !atEnd) {
                width := offset - candidate
                return count >= minimum ? candidate + 1 : 0
            }
            if atEnd && pinned && count == maximum
                return 0
            point := NumGet(subject, offset * 2, "UShort")
            units := 1
            if unicode && point >= 0xD800 && point <= 0xDBFF && offset + 1 < length {
                lowUnit := NumGet(subject, (offset + 1) * 2, "UShort")
                if lowUnit >= 0xDC00 && lowUnit <= 0xDFFF {
                    point := 0x10000 + ((point - 0xD800) << 10) + lowUnit - 0xDC00
                    units := 2
                }
            }
            if this.Multiline && (atStart || atEnd) {
                if (!atStart || !offset || ts_runtime_lineTerminator(NumGet(subject, offset * 2 - 2, "UShort")))
                    && (!atEnd || offset + units == length || ts_runtime_lineTerminator(NumGet(subject, (offset + units) * 2, "UShort")))
                    && (NumGet(table, point >> 3, "UChar") & (1 << (point & 7))) {
                    width := units
                    return offset + 1
                }
                if this.Sticky
                    return 0
                offset += units
                continue
            }
            if NumGet(table, point >> 3, "UChar") & (1 << (point & 7)) {
                offset += units
                if count != maximum
                    count += 1
                else if count == 0
                    candidate := offset
                else
                    candidate := ts_runtime_advanceStringIndex(input, candidate, unicode)
                continue
            }
            if count >= minimum && !atEnd {
                width := offset - candidate
                return candidate + 1
            }
            if pinned
                return 0
            offset += units
            candidate := offset
            count := 0
        }
    }

    Result(captures, input, position, groups, indices, namedIndices) {
        properties := ts_runtime_arrayProperties(captures, true).Descriptors
        properties.StoreDescriptor("index", ts_runtime_dataDescriptor(Float(position - 1)))
        properties.StoreDescriptor("input", ts_runtime_dataDescriptor(input))
        properties.StoreDescriptor("groups", ts_runtime_dataDescriptor(groups))
        if this.HasIndices {
            ts_runtime_arrayProperties(indices, true).Descriptors.StoreDescriptor("groups", ts_runtime_dataDescriptor(namedIndices))
            properties.StoreDescriptor("indices", ts_runtime_dataDescriptor(indices))
        }
        return captures
    }

    MatchSubject(input, length) {
        ; PCRE advances by code point. For unescaped ASCII patterns, private-use
        ; units cannot collide with a literal or backreference in the pattern.
        if this.Unicode || this.UnicodeSets || InStr(this.Source, "\\") || RegExMatch(this.Source, "[^\\x00-\\x7F]")
            return input
        if !InStr(this.Source, ".") && !InStr(this.Source, "[^")
            return input
        if !RegExMatch(input, "[^\\x00-\\x{FFFF}]")
            return input
        pointer := StrPtr(input)
        Loop length {
            offset := (A_Index - 1) * 2
            unit := NumGet(pointer, offset, "UShort")
            if unit < 0xD800 || unit > 0xDFFF
                continue
            if !IsSet(storage) {
                storage := Buffer(length * 2)
                DllCall("ntdll\\RtlMoveMemory", "Ptr", storage.Ptr, "Ptr", pointer, "UPtr", storage.Size)
            }
            NumPut("UShort", unit + 0x800, storage, offset)
        }
        return IsSet(storage) ? StrGet(storage, length, "UTF-16") : input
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
        return this.Exec(input, true)
    }
}

ts_runtime_regexpCharacterTable(chunks, unicode) {
    static tables := Map()
    key := chunks.Length == 1 ? (unicode ? "u" : "b") . chunks[1] : ""
    if key != "" && tables.Has(key)
        return tables[key]
    table := Buffer(unicode ? 0x22000 : 0x2000, 0)
    for chunk in chunks {
        Loop StrLen(chunk) // 12 {
            offset := (A_Index - 1) * 12 + 1
            first := Integer("0x" . SubStr(chunk, offset, 6))
            last := Integer("0x" . SubStr(chunk, offset + 6, 6))
            lowByte := first >> 3
            highByte := last >> 3
            if lowByte == highByte {
                mask := ((2 << (last - first)) - 1) << (first & 7)
                NumPut("UChar", NumGet(table, lowByte, "UChar") | mask, table, lowByte)
            } else {
                NumPut("UChar", NumGet(table, lowByte, "UChar") | ((255 << (first & 7)) & 255), table, lowByte)
                NumPut("UChar", NumGet(table, highByte, "UChar") | ((2 << (last & 7)) - 1), table, highByte)
                if highByte > lowByte + 1
                    DllCall("ucrtbase\\memset", "Ptr", table.Ptr + lowByte + 1, "Int", 255, "UPtr", highByte - lowByte - 1, "CDecl Ptr")
            }
        }
    }
    if key != "" {
        if tables.Count >= 64
            tables.Clear()
        tables[key] := table
    }
    return table
}`

export const regexpMatchRuntime = `ts_runtime_regexpMatch(pattern, value := unset, *) {
    if !ts_runtime_isObjectValue(pattern)
        throw TypeError("RegExp matching requires an object receiver")
    input := ts_runtime_stringCoerce(value ?? ts_runtime_undefined())
    flags := ts_runtime_stringCoerce(ts_runtime_dynamicRead(pattern, "flags"))
    if !InStr(flags, "g", true)
        return ts_runtime_regexpExecResult(pattern, input)
    matches := []
    ts_runtime_dynamicWrite(pattern, "lastIndex", 0.0)
    unicode := InStr(flags, "u", true) || InStr(flags, "v", true)
    while (result := ts_runtime_regexpExecResult(pattern, input)) != ts_runtime_null() {
        matched := ts_runtime_stringCoerce(ts_runtime_dynamicRead(result, "0"))
        matches.Push(matched)
        if !StrLen(matched) {
            index := ts_runtime_regexpLastIndex(pattern)
            ts_runtime_dynamicWrite(pattern, "lastIndex", Float(ts_runtime_advanceStringIndex(input, index, unicode)))
        }
    }
    if !matches.Length
        return ts_runtime_null()
    return matches
}`

export const regexpMatchAllRuntime = `ts_runtime_regexpMatchAll(pattern, value := unset, *) {
    if !ts_runtime_isObjectValue(pattern)
        throw TypeError("RegExp matching requires an object receiver")
    text := ts_runtime_stringCoerce(value ?? ts_runtime_undefined())
    constructor := ts_runtime_regexpSpeciesConstructor(pattern)
    flags := ts_runtime_stringCoerce(ts_runtime_dynamicRead(pattern, "flags"))
    matcher := ts_runtime_construct(constructor, pattern, flags)
    ts_runtime_dynamicWrite(matcher, "lastIndex", Float(ts_runtime_regexpLastIndex(pattern)))
    unicode := InStr(flags, "u", true) || InStr(flags, "v", true)
    return ts_runtime_RegExpStringIterator(matcher, text, InStr(flags, "g", true) != 0, unicode)
}

class ts_runtime_RegExpStringIterator {
    ts_runtime_intrinsicPrototype() => ts_runtime_iteratorPrototype("RegExp String Iterator")

    __New(matcher, text, globalMatch, unicode) {
        this.Matcher := matcher
        this.Text := text
        this.GlobalMatch := globalMatch
        this.Unicode := unicode
        this.Complete := false
    }

    Next(*) {
        if !this.Complete {
            matcher := this.Matcher
            result := ts_runtime_regexpExecResult(matcher, this.Text)
            if result != ts_runtime_null() {
                if !this.GlobalMatch
                    this.Complete := true
                else if !StrLen(ts_runtime_stringCoerce(ts_runtime_dynamicRead(result, "0"))) {
                    next := ts_runtime_advanceStringIndex(this.Text, ts_runtime_regexpLastIndex(matcher), this.Unicode)
                    ts_runtime_dynamicWrite(matcher, "lastIndex", Float(next))
                }
                return ts_runtime_createIteratorResult(result, false)
            }
        }
        return this.Close()
    }

    ts_runtime_iteratorNext(*) => this.Next()

    Close(*) {
        this.Complete := true
        return ts_runtime_createIteratorResult(ts_runtime_undefined(), true)
    }

    ts_runtime_symbol_iterator() => this
}`
