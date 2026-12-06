export const regexpRuntime = `class ts_runtime_RegExp {
    ts_runtime_intrinsicPrototype() => ts_runtime_regexpIntrinsic()["prototype"]

    __New(source, flags, chunks := unset, surrogate := 0) {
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

    OwnProperties(create := false) {
        if this.HasOwnProp("PropertyState")
            return this.PropertyState
        return create ? (this.PropertyState := ts_runtime_RecordMap()) : false
    }

    ReadProperty(key, receiver) {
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
            return ts_runtime_classMethodValue(descriptor.Owner, member, descriptor)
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
            if owner.Accessors.Has(key) {
                setter := owner.Accessors[key].Set
                if setter == ts_runtime_undefined()
                    return false
                ts_runtime_callWithReceiver(setter, receiver, value)
                return true
            }
            if owner.Attributes.Has(key) && !owner.Attributes[key].Writable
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

    Exec(input) {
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
    undefined := ts_runtime_undefined()
    matches.DefineProp("MatchIndex", {Value: undefined})
    matches.DefineProp("Input", {Value: undefined})
    matches.DefineProp("Groups", {Value: undefined})
    matches.DefineProp("Indices", {Value: undefined})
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
                return Map("done", false, "value", result)
            }
        }
        return this.Close()
    }

    ts_runtime_iteratorNext(*) => this.Next()

    Close(*) {
        this.Complete := true
        return Map("done", true, "value", ts_runtime_undefined())
    }

    ts_runtime_symbol_iterator() => this
}`
