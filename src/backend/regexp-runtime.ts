export const regexpRuntime = `class ts_runtime_RegExp {
    __New(source, flags, chunks := unset) {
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
        start := stateful ? Max(Floor(this.LastIndex), 0) + 1 : 1
        length := StrLen(input)
        if (this.Unicode || this.UnicodeSets) && start > 1 && start <= length {
            low := NumGet(StrPtr(input), (start - 1) * 2, "UShort")
            high := NumGet(StrPtr(input), (start - 2) * 2, "UShort")
            if low >= 0xDC00 && low <= 0xDFFF && high >= 0xD800 && high <= 0xDBFF
                start -= 1
        }
        position := start <= length + 1 ? RegExMatch(input, this.Pattern, &match, start) : 0
        if !position {
            if stateful
                this.LastIndex := Float(0)
            return ts_runtime_null()
        }
        if stateful
            this.LastIndex := Float(position - 1 + match.Len)
        captures := []
        groups := ts_runtime_undefined()
        indices := this.HasIndices ? [] : ts_runtime_undefined()
        namedIndices := ts_runtime_undefined()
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
        captures.DefineProp("MatchIndex", {Value: Float(position - 1)})
        captures.DefineProp("Input", {Value: input})
        captures.DefineProp("Groups", {Value: groups})
        if this.HasIndices
            indices.DefineProp("Groups", {Value: namedIndices})
        captures.DefineProp("Indices", {Value: indices})
        return captures
    }

    Test(input) {
        return !(this.Exec(input) == ts_runtime_null())
    }
}`
