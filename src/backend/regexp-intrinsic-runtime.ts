export const regexpIntrinsicRuntime = String.raw`ts_runtime_regexpIntrinsic() {
    static instance := ts_runtime_newRegExpIntrinsic()
    return instance
}

ts_runtime_newRegExpIntrinsic() {
    prototype := ts_runtime_builtInPrototype("RegExp")
    constructor := ts_runtime_IntrinsicFunction("RegExp", 2.0, ts_runtime_regexpCall, ts_runtime_regexpConstruct)
    constructor.NativeClass := ts_runtime_RegExp
    ts_runtime_intrinsicProperty(constructor, "prototype", prototype, false, false)
    ts_runtime_intrinsicProperty(prototype, "constructor", constructor, true, true)
    getter := ts_runtime_IntrinsicFunction("get [Symbol.species]", 0.0, ts_runtime_regexpSpecies, false, true)
    constructor.StoreDescriptor(ts_runtime_wellKnownSymbol("species"),
        Map("get", getter, "set", ts_runtime_undefined(), "enumerable", false, "configurable", true))
    return constructor
}

ts_runtime_regexpSpecies(receiver, *) => receiver

ts_runtime_regexpIsPattern(value) {
    if !ts_runtime_isObjectValue(value)
        return false
    marker := ts_runtime_dynamicRead(value, ts_runtime_wellKnownSymbol("match"))
    return marker == ts_runtime_undefined() ? value is ts_runtime_RegExp : ts_runtime_truthy(marker)
}

ts_runtime_stringPatternMethod(receiver, pattern, method, requireGlobal := false) {
    if ts_runtime_isNullish(receiver)
        throw TypeError("A string method requires a receiver")
    if ts_runtime_isNullish(pattern)
        return ts_runtime_undefined()
    if requireGlobal && ts_runtime_regexpIsPattern(pattern) {
        flags := ts_runtime_dynamicRead(pattern, "flags")
        if ts_runtime_isNullish(flags) || !InStr(ts_runtime_stringCoerce(flags), "g", true)
            throw TypeError("A global regular expression is required")
    }
    return ts_runtime_dynamicRead(pattern, ts_runtime_wellKnownSymbol(method))
}

ts_runtime_stringMatch(method, receiver, pattern := unset, *) {
    pattern := pattern ?? ts_runtime_undefined()
    all := method == "matchAll"
    callback := ts_runtime_stringPatternMethod(receiver, pattern, method, all)
    if !ts_runtime_isNullish(callback)
        return ts_runtime_dynamicInvoke(callback, pattern, receiver)
    text := ts_runtime_stringCoerce(receiver)
    regex := ts_runtime_regexpConstruct(pattern, all ? "g" : "")
    callback := ts_runtime_dynamicRead(regex, ts_runtime_wellKnownSymbol(method))
    return ts_runtime_dynamicInvoke(callback, regex, text)
}

ts_runtime_regexpCall(pattern := unset, flags := unset, *) {
    pattern := pattern ?? ts_runtime_undefined()
    isPattern := ts_runtime_regexpIsPattern(pattern)
    if isPattern && (!IsSet(flags) || flags == ts_runtime_undefined())
        && ts_runtime_dynamicRead(pattern, "constructor") == ts_runtime_regexpIntrinsic()
        return pattern
    return ts_runtime_regexpCreate(pattern, flags?, isPattern)
}

ts_runtime_regexpConstruct(pattern := unset, flags := unset, *) {
    pattern := pattern ?? ts_runtime_undefined()
    return ts_runtime_regexpCreate(pattern, flags?, ts_runtime_regexpIsPattern(pattern))
}

ts_runtime_regexpCreate(pattern, flags := unset, isPattern := false) {
    specifyFlags := IsSet(flags) && flags != ts_runtime_undefined()
    if pattern is ts_runtime_RegExp {
        appendSticky := specifyFlags && Type(flags) == "String" && !pattern.Sticky && flags == pattern.Flags . "y"
        if !specifyFlags || appendSticky || Type(flags) == "String" && flags == pattern.Flags {
            copy := ts_runtime_RegExp(pattern.Source, appendSticky ? flags : pattern.Flags, [], pattern.Surrogate, pattern.CharacterSet)
            copy.Pattern := appendSticky ? "A" . pattern.Pattern : pattern.Pattern
            copy.CharacterTable := pattern.CharacterTable
            return copy
        }
        source := pattern.Source
    } else if isPattern {
        source := ts_runtime_dynamicRead(pattern, "source")
        if !specifyFlags
            flags := ts_runtime_dynamicRead(pattern, "flags")
    } else
        source := pattern
    source := source == ts_runtime_undefined() ? "" : ts_runtime_stringCoerce(source)
    text := !IsSet(flags) || flags == ts_runtime_undefined() ? "" : ts_runtime_stringCoerce(flags)
    if RegExMatch(text, "[^dgimsuvy]|(.).*\1") || (InStr(text, "u") && InStr(text, "v"))
        return ts_runtime_regexpSyntax("Invalid regular expression flags")
    flags := ""
    Loop Parse "dgimsuvy" {
        if InStr(text, A_LoopField, true)
            flags .= A_LoopField
    }
    if InStr(flags, "v") || RegExMatch(source, "\\[pP]\{")
        return ts_runtime_regexpSyntax("Unicode set patterns require a compile-time pattern")
    prepared := RegExReplace(source, "(\\\\)(*SKIP)(*F)|\\u([0-9A-Fa-f]{4})", "\x{$2}")
    if InStr(flags, "u")
        prepared := RegExReplace(prepared, "(\\\\)(*SKIP)(*F)|\\u\{([0-9A-Fa-f]+)\}", "\x{$2}")
    regex := ts_runtime_RegExp(ts_runtime_regexpEscapeSource(source), flags, [prepared])
    try RegExMatch("", regex.Pattern)
    catch Error as failure
        return ts_runtime_regexpSyntax(failure.Message)
    return regex
}

ts_runtime_regexpSyntax(message) {
    throw ts_runtime_SyntaxError(message)
}

ts_runtime_regexpEscapeSource(source) {
    if source == ""
        return "(?:)"
    result := ""
    escaped := false
    Loop Parse source {
        unit := A_LoopField
        switch unit {
        case Chr(10): result .= (escaped ? "" : "\") . "n"
        case Chr(13): result .= (escaped ? "" : "\") . "r"
        case Chr(0x2028): result .= (escaped ? "" : "\") . "u2028"
        case Chr(0x2029): result .= (escaped ? "" : "\") . "u2029"
        case "/": result .= escaped ? "/" : "\/"
        default: result .= unit
        }
        escaped := unit == "\" && !escaped
    }
    return result
}`
