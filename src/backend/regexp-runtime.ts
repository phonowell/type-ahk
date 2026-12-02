export const regexpRuntime = `class ts_runtime_RegExp {
    __New(source, flags) {
        this.Source := source
        this.Flags := flags
        this.LastIndex := Float(0)
        this.Global := InStr(flags, "g") > 0
        this.IgnoreCase := InStr(flags, "i") > 0
        this.Multiline := InStr(flags, "m") > 0
        this.DotAll := InStr(flags, "s") > 0
        this.Sticky := InStr(flags, "y") > 0
        options := (this.IgnoreCase ? "i" : "") . (this.Multiline ? "m" : "D") . (this.DotAll ? "s" : "")
        options .= this.Sticky ? "A" : ""
        this.Pattern := options . ")" . source
    }

    Exec(input) {
        stateful := this.Global || this.Sticky
        start := stateful ? Max(Floor(this.LastIndex), 0) + 1 : 1
        position := start <= StrLen(input) + 1 ? RegExMatch(input, this.Pattern, &match, start) : 0
        if !position {
            if stateful
                this.LastIndex := Float(0)
            return ts_runtime_null()
        }
        if stateful
            this.LastIndex := Float(position - 1 + match.Len)
        captures := []
        groups := ts_runtime_undefined()
        Loop match.Count + 1 {
            index := A_Index - 1
            value := match.Pos(index) ? match[index] : ts_runtime_undefined()
            captures.Push(value)
            if captureName := match.Name(index) {
                if groups == ts_runtime_undefined()
                    groups := Map()
                groups[captureName] := value
            }
        }
        captures.DefineProp("MatchIndex", {Value: Float(position - 1)})
        captures.DefineProp("Input", {Value: input})
        captures.DefineProp("Groups", {Value: groups})
        return captures
    }

    Test(input) {
        return !(this.Exec(input) == ts_runtime_null())
    }
}`
