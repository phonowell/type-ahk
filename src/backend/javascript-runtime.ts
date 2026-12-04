export const javaScriptRuntime = `ts_runtime_callJavaScript(name, arguments) {
    static engine := ts_runtime_JSRuntime()
    response := DllCall(engine.Invoke, "AStr", name, "AStr", ts_runtime_encodeJavaScript(arguments, 0, true), "AStr")
    position := 2
    if SubStr(response, 1, 1) == "e"
        throw Error(ts_runtime_decodeJavaScript(response, &position))
    if SubStr(response, 1, 1) != "r"
        throw Error("The JavaScript engine did not return a result")
    return ts_runtime_decodeJavaScript(response, &position, ts_runtime_Uint8Array)
}

class ts_runtime_JSRuntime {
    __New() {
        this.TempFile := ""
        path := A_ScriptDir . "\\type-ahk-js.dll"
        if A_IsCompiled {
            path := A_Temp . "\\type-ahk-js-" . DllCall("GetCurrentProcessId", "UInt") . "-" . A_TickCount . ".dll"
            FileInstall("type-ahk-js.dll", path)
            this.TempFile := path
        }
        this.Library := DllCall("LoadLibraryW", "WStr", path, "Ptr")
        try {
            if !this.Library
                throw Error("Could not load the type-ahk JavaScript engine")
            initialize := this.Export("type_ahk_js_initialize")
            this.Invoke := this.Export("type_ahk_js_invoke")
            this.Dispose := this.Export("type_ahk_js_dispose")
            source := ""
            for fragment in ts_runtime_jsModuleSource()
                source .= fragment
            sourceBytes := Buffer(StrPut(source, "UTF-8"))
            StrPut(source, sourceBytes, "UTF-8")
            errorMessage := StrGet(DllCall(initialize, "Ptr", sourceBytes, "Ptr"), "UTF-8")
            if errorMessage != ""
                throw Error(errorMessage)
            OnExit((*) => this.Close())
        } catch Any as failure {
            this.Close()
            throw failure
        }
    }

    Export(name) {
        address := DllCall("GetProcAddress", "Ptr", this.Library, "AStr", name, "Ptr")
        if !address
            throw Error("Invalid type-ahk JavaScript engine: missing " . name)
        return address
    }

    Close() {
        if this.Library {
            if ObjHasOwnProp(this, "Dispose")
                DllCall(this.Dispose)
            DllCall("FreeLibrary", "Ptr", this.Library)
            this.Library := 0
        }
        if this.TempFile != ""
            try FileDelete(this.TempFile)
    }
}`

export const javaScriptValueRuntime = `ts_runtime_encodeJavaScript(value, depth := 0, allowBytes := false) {
    if depth > 64
        throw TypeError("JavaScript bridge data is circular or too deeply nested")
    if value == ts_runtime_undefined()
        return "u"
    if value == ts_runtime_null()
        return "z"
    switch Type(value) {
    case "Integer": return value ? "t" : "f"
    case "Float":
        if !ts_runtime_numberIsFinite(value)
            throw TypeError("JavaScript bridge numbers must be finite")
        text := value == 0 && ts_runtime_numberNegative(value) ? "-0" : ts_runtime_numberString(value)
        return "n" . StrLen(text) . ":" . text
    case "String":
        encoded := ""
        Loop StrLen(value)
            encoded .= Format("{:04X}", NumGet(StrPtr(value) + 2 * (A_Index - 1), "UShort"))
        return "s" . StrLen(encoded) . ":" . encoded
    }
    if allowBytes && Type(value) == "ts_runtime_Uint8Array" {
        encoded := ""
        Loop value.Count
            encoded .= Format("{:02X}", NumGet(value.Buffer.Storage, value.Offset + A_Index - 1, "UChar"))
        return "b" . StrLen(encoded) . ":" . encoded
    }
    if value is Array {
        encoded := "a" . value.Length . ":"
        Loop value.Length {
            if !value.Has(A_Index)
                throw TypeError("JavaScript bridge arrays must be dense")
            encoded .= ts_runtime_encodeJavaScript(value[A_Index], depth + 1, allowBytes)
        }
        return encoded
    }
    if value is Map {
        fields := ""
        count := 0
        for key, item in value {
            if Type(key) != "String"
                throw TypeError("JavaScript bridge records require string keys")
            fields .= ts_runtime_encodeJavaScript(key) . ts_runtime_encodeJavaScript(item, depth + 1, allowBytes)
            count++
        }
        return "o" . count . ":" . fields
    }
    throw TypeError("JavaScript bridge values must be finite numbers or copyable data")
}

ts_runtime_decodeJavaScript(text, &position, byteArray := false) {
    tag := SubStr(text, position++, 1)
    switch tag {
    case "u": return ts_runtime_undefined()
    case "z": return ts_runtime_null()
    case "t": return true
    case "f": return false
    }
    separator := InStr(text, ":", true, position)
    if !separator
        throw Error("Invalid JavaScript bridge data")
    size := Integer(SubStr(text, position, separator - position))
    position := separator + 1
    if tag == "a" {
        values := []
        Loop size
            values.Push(ts_runtime_decodeJavaScript(text, &position, byteArray))
        return values
    }
    if tag == "o" {
        record := ts_runtime_RecordMap()
        Loop size {
            key := ts_runtime_decodeJavaScript(text, &position, byteArray)
            record[key] := ts_runtime_decodeJavaScript(text, &position, byteArray)
        }
        return record
    }
    chunk := SubStr(text, position, size)
    position += size
    if tag == "n"
        return chunk == "-0" ? ts_runtime_numberConstant("negativeZero") : Float(chunk)
    if tag == "b" && byteArray {
        value := byteArray.Call(Float(size // 2))
        Loop size // 2
            NumPut("UChar", Integer("0x" . SubStr(chunk, 2 * A_Index - 1, 2)), value.Buffer.Storage, A_Index - 1)
        return value
    }
    if tag == "s" {
        value := ""
        Loop size // 4
            value .= Chr(Integer("0x" . SubStr(chunk, 4 * A_Index - 3, 4)))
        return value
    }
    throw Error("Invalid JavaScript bridge data")
}`
