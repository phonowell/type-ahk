export const jsonIntrinsicRuntime = `ts_runtime_jsonIntrinsic() {
    static instance := ts_runtime_newJsonIntrinsic()
    return instance
}

ts_runtime_newJsonIntrinsic() {
    object := ts_runtime_RecordMap()
    ts_runtime_intrinsicProperty(object, "parse", ts_runtime_IntrinsicFunction("parse", 2.0, ts_runtime_jsonParse))
    ts_runtime_intrinsicProperty(object, "stringify", ts_runtime_IntrinsicFunction("stringify", 3.0, ts_runtime_jsonStringify))
    ts_runtime_intrinsicProperty(object, ts_runtime_wellKnownSymbol("toStringTag"), "JSON", false, true)
    return object
}`

export const jsonRuntime = String.raw`ts_runtime_jsonParse(input := unset, reviver := unset, extra*) {
    input := IsSet(input) ? ts_runtime_stringCoerce(input) : "undefined"
    position := 1
    value := ts_runtime_jsonRead(&input, &position)
    ts_runtime_jsonWhitespace(&input, &position)
    if position <= StrLen(input)
        ts_runtime_jsonSyntax(position)
    if IsSet(reviver) && ts_runtime_typeOf(reviver) == "function"
        return ts_runtime_jsonRevive(ts_runtime_RecordMap("", value), "", reviver)
    return value
}

ts_runtime_jsonWhitespace(&text, &position) {
    static whitespace := " " . Chr(9) . Chr(10) . Chr(13)
    while position <= StrLen(text) && InStr(whitespace, SubStr(text, position, 1), true)
        position++
}

ts_runtime_jsonSyntax(position) {
    throw ts_runtime_SyntaxError("Invalid JSON at position " . (position - 1))
}

ts_runtime_jsonRead(&text, &position) {
    stack := []
    loop {
        ts_runtime_jsonWhitespace(&text, &position)
        token := SubStr(text, position, 1)
        if token == "[" || token == "{" {
            array := token == "["
            value := array ? [] : ts_runtime_RecordMap()
            closing := array ? "]" : "}"
            position++
            ts_runtime_jsonWhitespace(&text, &position)
            if SubStr(text, position, 1) != closing {
                stack.Push({Container: value, Closing: closing, Key: array ? "" : ts_runtime_jsonKey(&text, &position)})
                continue
            }
            position++
        } else
            value := ts_runtime_jsonScalar(&text, &position, token)
        loop {
            if !stack.Length
                return value
            frame := stack[stack.Length]
            if frame.Closing == "]"
                frame.Container.Push(value)
            else
                frame.Container.SetData(frame.Key, value)
            ts_runtime_jsonWhitespace(&text, &position)
            separator := SubStr(text, position++, 1)
            if separator == frame.Closing {
                value := stack.Pop().Container
                continue
            }
            if separator != ","
                ts_runtime_jsonSyntax(position - 1)
            if frame.Closing == "}"
                frame.Key := ts_runtime_jsonKey(&text, &position)
            break
        }
    }
}

ts_runtime_jsonKey(&text, &position) {
    ts_runtime_jsonWhitespace(&text, &position)
    if SubStr(text, position, 1) != Chr(34)
        ts_runtime_jsonSyntax(position)
    key := ts_runtime_jsonReadString(&text, &position)
    if ts_runtime_stringHasNul(&key)
        throw ts_runtime_SyntaxError("JSON property keys containing NUL are unsupported")
    ts_runtime_jsonWhitespace(&text, &position)
    if SubStr(text, position++, 1) != ":"
        ts_runtime_jsonSyntax(position - 1)
    return key
}

ts_runtime_jsonScalar(&text, &position, token) {
    switch token {
    case Chr(34): return ts_runtime_jsonReadString(&text, &position)
    case "f":
        if SubStr(text, position, 5) == "false" {
            position += 5
            return false
        }
    case "t":
        if SubStr(text, position, 4) == "true" {
            position += 4
            return true
        }
    case "n":
        if SubStr(text, position, 4) == "null" {
            position += 4
            return ts_runtime_null()
        }
    case "-", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9":
        static numberCharacters := "0123456789.eE+-"
        ; Give PCRE just the candidate token, so its UTF-16 validation is bounded.
        length := DllCall("msvcrt\wcsspn", "Ptr", StrPtr(text) + (position - 1) * 2,
            "Ptr", StrPtr(numberCharacters), "CDecl UPtr")
        number := SubStr(text, position, length)
        if RegExMatch(number, "\A-?(?:0|[1-9][0-9]*)(?:[.][0-9]+)?(?:[eE][+-]?[0-9]+)?", &span) {
            position += span.Len
            return DllCall("msvcrt\wcstod", "WStr", span[0], "Ptr", 0, "CDecl Double")
        }
    }
    ts_runtime_jsonSyntax(position)
}

ts_runtime_jsonReadString(&text, &position) {
    static stops := ts_runtime_jsonStringStops()
    value := ""
    position++
    length := StrLen(text)
    start := StrPtr(text)
    while position <= length {
        span := DllCall("msvcrt\wcscspn", "Ptr", start + (position - 1) * 2,
            "Ptr", StrPtr(stops), "CDecl UPtr")
        if span {
            value .= SubStr(text, position, span)
            position += span
        }
        if position > length
            break
        code := NumGet(start, (position - 1) * 2, "UShort")
        if code == 34 {
            position++
            return value
        }
        if code < 32
            ts_runtime_jsonSyntax(position)
        position++
        escape := SubStr(text, position++, 1)
        switch escape {
        case Chr(34), "\", "/": value .= escape
        case "b": value .= Chr(8)
        case "f": value .= Chr(12)
        case "n": value .= Chr(10)
        case "r": value .= Chr(13)
        case "t": value .= Chr(9)
        case "u":
            digits := SubStr(text, position, 4)
            if !RegExMatch(digits, "\A[0-9a-fA-F]{4}\z")
                ts_runtime_jsonSyntax(position)
            value .= Chr(Integer("0x" . digits))
            position += 4
        default: ts_runtime_jsonSyntax(position - 1)
        }
    }
    ts_runtime_jsonSyntax(position)
}

ts_runtime_jsonStringStops() {
    stops := Chr(34) . "\"
    Loop 31
        stops .= Chr(A_Index)
    return stops
}

ts_runtime_jsonRevive(holder, key, reviver) {
    value := ts_runtime_dynamicRead(holder, key)
    if ts_runtime_isObjectValue(value) {
        if ts_runtime_jsonIsArray(value) {
            length := ts_runtime_jsonLength(ts_runtime_dynamicRead(value, "length"))
            index := 0.0
            while index < length {
                property := ts_runtime_jsonIndexKey(index)
                revived := ts_runtime_jsonRevive(value, property, reviver)
                if revived == ts_runtime_undefined()
                    ts_runtime_jsonDelete(value, property)
                else
                    ts_runtime_tryDefineDescriptor(value, property, ts_runtime_dataDescriptor(revived))
                index += 1
            }
        } else {
            keys := []
            for property in ts_runtime_objectOwnKeys(value, false)
                if ts_runtime_ownEnumerable(value, property)
                    keys.Push(property)
            for property in keys {
                revived := ts_runtime_jsonRevive(value, property, reviver)
                if revived == ts_runtime_undefined()
                    ts_runtime_jsonDelete(value, property)
                else
                    ts_runtime_tryDefineDescriptor(value, property, ts_runtime_dataDescriptor(revived))
            }
        }
    }
    return ts_runtime_callWithReceiver(reviver, holder, key, value)
}

ts_runtime_jsonIsArray(value) {
    while Type(value) == "ts_runtime_Proxy" {
        if !value.Handler
            throw TypeError("Proxy has been revoked")
        value := value.Target
    }
    return value is Array
}

ts_runtime_jsonLength(value) {
    number := ts_runtime_toInteger(value)
    if number <= 0
        return 0.0
    if number > 9007199254740991
        return 9007199254740991.0
    return Float(number)
}

ts_runtime_jsonIndexKey(index) {
    return String(Integer(index))
}

ts_runtime_jsonDelete(holder, key) {
    if Type(holder) == "ts_runtime_Proxy"
        return holder.Operation("deleteProperty", key)
    if holder is Array
        return ts_runtime_arrayDeleteProperty(holder, key)
    descriptor := ts_runtime_ownPropertyDescriptor(holder, key)
    if !descriptor
        return true
    if !descriptor["configurable"]
        return false
    ts_runtime_dynamicDelete(holder, key)
    return true
}

ts_runtime_jsonGet(holder, key) {
    return ts_runtime_dynamicRead(holder, key)
}

ts_runtime_jsonStringify(value := unset, replacer := unset, space := unset, extra*) {
    value := IsSet(value) ? value : ts_runtime_undefined()
    callback := false
    keys := false
    if IsSet(replacer) {
        if ts_runtime_typeOf(replacer) == "function"
            callback := replacer
        else if ts_runtime_jsonIsArray(replacer) {
            keys := []
            seen := Map()
            Loop ts_runtime_arrayLikeLength(replacer) {
                entry := ts_runtime_arrayLikeGet(replacer, A_Index - 1)
                if Type(entry) != "String" && Type(entry) != "Float" && !(entry is ts_runtime_BoxedString)
                    && !(entry is ts_runtime_PrimitiveBox && (Type(entry.Value) == "Float" || Type(entry.Value) == "String"))
                    continue
                key := ts_runtime_stringCoerce(entry)
                if !seen.Has(key) {
                    seen[key] := true
                    keys.Push(key)
                }
            }
        }
    }
    space := IsSet(space) ? ts_runtime_jsonUnbox(space) : ""
    gap := ""
    if Type(space) == "String"
        gap := SubStr(space, 1, 10)
    else if Type(space) == "Float"
        gap := ts_runtime_stringRepeat(" ", Min(10, Max(0, ts_runtime_toInteger(space))))
    return ts_runtime_jsonSerialize(ts_runtime_RecordMap("", value), "", {Callback: callback, Keys: keys, Gap: gap, Active: Map()}, "")
}

ts_runtime_jsonUnbox(value) {
    if value is ts_runtime_BoxedString
        return ts_runtime_stringCoerce(value)
    if value is ts_runtime_PrimitiveBox {
        switch Type(value.Value) {
        case "Float":
            number := ts_runtime_toNumeric(value)
            if Type(number) != "Float"
                throw TypeError("Cannot convert BigInt to Number")
            return number
        case "String": return ts_runtime_stringCoerce(value)
        case "Integer", "ts_runtime_BigInt": return value.Value
        }
    }
    return value
}

ts_runtime_jsonSerialize(holder, key, state, indent) {
    stack := []
    loop {
        encoded := ts_runtime_jsonEncodeItem(holder, key, state)
        if ts_runtime_isObjectValue(encoded) {
            if state.Active.Has(encoded)
                throw TypeError("Cannot serialize a circular structure to JSON")
            state.Active[encoded] := true
            array := ts_runtime_jsonIsArray(encoded)
            keys := array ? false : state.Keys ? state.Keys : ts_runtime_recordKeys(
                encoded is ts_runtime_RecordMap ? encoded : ts_runtime_classOwnKeys(encoded))
            stack.Push({Container: encoded, Keys: keys, Index: 0, Items: [], Indent: indent,
                Count: array ? ts_runtime_arrayLikeLength(encoded) : keys.Length})
            indent .= state.Gap
        } else if stack.Length {
            frame := stack[stack.Length]
            if !frame.Keys
                frame.Items.Push(encoded == ts_runtime_undefined() ? "null" : encoded)
            else if encoded != ts_runtime_undefined()
                frame.Items.Push(ts_runtime_jsonQuote(key) . (StrLen(indent) ? ": " : ":") . encoded)
        }
        loop {
            if !stack.Length
                return encoded
            frame := stack[stack.Length]
            pending := false
            while frame.Index < frame.Count {
                frame.Index++
                key := frame.Keys ? frame.Keys[frame.Index] : String(frame.Index - 1)
                if Type(key) == "String" {
                    pending := true
                    holder := frame.Container
                    break
                }
            }
            if pending
                break
            stack.Pop()
            state.Active.Delete(frame.Container)
            encoded := ts_runtime_jsonJoin(frame.Keys ? "{" : "[", frame.Keys ? "}" : "]", frame.Items, frame.Indent, indent)
            indent := frame.Indent
            if !stack.Length
                return encoded
            parent := stack[stack.Length]
            if parent.Keys
                encoded := ts_runtime_jsonQuote(parent.Keys[parent.Index]) . (StrLen(indent) ? ": " : ":") . encoded
            parent.Items.Push(encoded)
        }
    }
}

ts_runtime_jsonEncodeItem(holder, key, state) {
    value := ts_runtime_jsonGet(holder, key)
    if ts_runtime_isObjectValue(value) || Type(value) == "ts_runtime_BigInt" {
        hook := ts_runtime_dynamicRead(value, "toJSON")
        if ts_runtime_typeOf(hook) == "function"
            value := ts_runtime_callWithReceiver(hook, value, key)
    }
    if state.Callback
        value := ts_runtime_callWithReceiver(state.Callback, holder, key, value)
    value := ts_runtime_jsonUnbox(value)
    if value == ts_runtime_null()
        return "null"
    switch ts_runtime_typeOf(value) {
    case "string": return ts_runtime_jsonQuote(value)
    case "boolean": return value ? "true" : "false"
    case "number": return ts_runtime_numberIsFinite(value) ? ts_runtime_numberString(value) : "null"
    case "bigint": throw TypeError("Cannot serialize BigInt to JSON")
    case "undefined", "function", "symbol": return ts_runtime_undefined()
    }
    return value
}

ts_runtime_jsonJoin(open, close, items, indent, next) {
    if !items.Length
        return open . close
    multiline := StrLen(next) != 0
    prefix := multiline ? Chr(10) . next : ""
    text := open . prefix . items[1]
    Loop items.Length - 1
        text .= "," . prefix . items[A_Index + 1]
    return text . (multiline ? Chr(10) . indent : "") . close
}

ts_runtime_jsonQuote(text) {
    quote := Chr(34)
    try {
        if RegExMatch(text, "\A[\x20-\x21\x23-\x5b\x5d-\x{d7ff}\x{e000}-\x{ffff}]*\z")
            return quote . text . quote
    }
    result := quote
    Loop StrLen(text) {
        index := A_Index
        code := NumGet(StrPtr(text), (index - 1) * 2, "UShort")
        switch code {
        case 34: result .= "\" . quote
        case 92: result .= "\\"
        case 8: result .= "\b"
        case 9: result .= "\t"
        case 10: result .= "\n"
        case 12: result .= "\f"
        case 13: result .= "\r"
        default:
            if code < 32 || (code >= 0xD800 && code <= 0xDFFF && !ts_runtime_jsonPairedSurrogate(text, index, code))
                result .= Format("\u{:04x}", code)
            else
                result .= SubStr(text, index, 1)
        }
    }
    return result . quote
}

ts_runtime_jsonPairedSurrogate(text, index, code) {
    if code <= 0xDBFF {
        next := index < StrLen(text) ? NumGet(StrPtr(text), index * 2, "UShort") : 0
        return next >= 0xDC00 && next <= 0xDFFF
    }
    previous := index > 1 ? NumGet(StrPtr(text), (index - 2) * 2, "UShort") : 0
    return previous >= 0xD800 && previous <= 0xDBFF
}`
