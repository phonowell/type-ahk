export const regexpIntrinsicRuntime = String.raw`ts_runtime_regexpIntrinsic() => ts_runtime_installedPrototype("RegExp").ts_runtime_originalConstructor

ts_runtime_installRegExp() {
    prototype := ts_runtime_builtInPrototype("RegExp")
    ts_runtime_installRegExpPrototype(prototype)
    constructor := ts_runtime_IntrinsicFunction("RegExp", 2.0, ts_runtime_regexpCall, ts_runtime_regexpConstruct)
    constructor.NativeClass := ts_runtime_RegExp
    ts_runtime_intrinsicProperty(constructor, "prototype", prototype, false, false)
    ts_runtime_intrinsicProperty(prototype, "constructor", constructor)
    getter := ts_runtime_IntrinsicFunction("get [Symbol.species]", 0.0, ts_runtime_regexpSpecies, false, true)
    constructor.StoreDescriptor(ts_runtime_wellKnownSymbol("species"),
        Map("get", getter, "set", ts_runtime_undefined(), "enumerable", false, "configurable", true))
    prototype.ts_runtime_originalConstructor := constructor
}

ts_runtime_regexpSpecies(receiver, *) => receiver

ts_runtime_regexpIsPattern(value) {
    if !ts_runtime_isObjectValue(value)
        return false
    marker := ts_runtime_dynamicRead(value, ts_runtime_wellKnownSymbol("match"))
    return marker == ts_runtime_undefined() ? value is ts_runtime_RegExpState : ts_runtime_truthy(marker)
}

ts_runtime_stringPatternMethod(receiver, pattern, method, requireGlobal := false) {
    if ts_runtime_isNullish(receiver)
        throw TypeError("A string method requires a receiver")
    if !ts_runtime_isObjectValue(pattern)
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
            copy := ts_runtime_RegExp(pattern.Source, appendSticky ? flags : pattern.Flags, [],
                pattern.Surrogate, pattern.CharacterSet, pattern.CaptureNames, pattern.Matcher)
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
    ; An exact nonempty literal repeated beyond the maximum string size
    ; cannot match. Keep the original source observable on the instance.
    if RegExMatch(source, "\A[a-zA-Z0-9]\{([0-9]{10,})(?:,([0-9]*))?\}\??\z", &large)
        && Float(large[1]) > 0x7fffffff && (large[2] == "" || Float(large[2]) >= Float(large[1]))
        return ts_runtime_RegExp(source, flags, ["(?!)"])
    prepared := ts_runtime_regexpRuntimePattern(source, flags)
    plan := false
    if InStr(flags, "u", true) && !InStr(flags, "i", true) {
        literal := StrLen(source) == 4 && SubStr(source, 1, 1) == "[" && SubStr(source, -1) == "]"
            ? SubStr(source, 2, 2) : source
        if StrLen(literal) == 2 && (point := Ord(literal)) > 0xffff
            plan := [[Format("{:06X}{:06X}", point, point)], 1, 1, true, false, false]
    }
    regex := ts_runtime_RegExp(ts_runtime_regexpEscapeSource(source), flags, [prepared], 0, plan)
    try RegExMatch("", regex.Pattern)
    catch Error as failure
        return ts_runtime_regexpSyntax(failure.Message)
    return regex
}

ts_runtime_regexpRuntimePattern(source, flags) {
    unicode := InStr(flags, "u", true)
    multiline := InStr(flags, "m", true)
    dotAll := InStr(flags, "s", true)
    lineEnds := "\x0A\x0D\x{2028}\x{2029}"
    spaces := "\x09-\x0D\x20\xA0\x{1680}\x{2000}-\x{200A}\x{2028}\x{2029}\x{202F}\x{205F}\x{3000}\x{FEFF}"
    other := "\x00-\x08\x0E-\x1F\x21-\x9F\xA1-\x{167F}\x{1681}-\x{1FFF}"
        . "\x{200B}-\x{2027}\x{202A}-\x{202E}\x{2030}-\x{205E}\x{2060}-\x{2FFF}"
        . "\x{3001}-\x{FEFE}\x{FF00}-\x{10FFFF}"
    output := ""
    inside := false
    index := 1
    length := StrLen(source)
    while index <= length {
        if !NumGet(StrPtr(source), (index - 1) * 2, "UShort") {
            output .= "\x00"
            index++
            continue
        }
        unit := SubStr(source, index++, 1)
        if unit == "\" {
            if index <= length && !NumGet(StrPtr(source), (index - 1) * 2, "UShort") {
                if unicode
                    return ts_runtime_regexpSyntax("Invalid Unicode identity escape")
                output .= "\x00"
                index++
                continue
            }
            escape := SubStr(source, index++, 1)
            if escape == ""
                return ts_runtime_regexpSyntax("Unterminated regular expression escape")
            if unicode && (inside && escape == "B" || escape == "k" && (inside || SubStr(source, index, 1) != "<"))
                return ts_runtime_regexpSyntax("Invalid Unicode character escape")
            if escape == "s" || escape == "S" {
                ranges := escape == "s" ? spaces : other
                output .= inside ? ranges : "[" . ranges . "]"
            } else if escape == "u" || escape == "x" {
                expression := escape == "x" ? "\A([0-9a-fA-F]{2})"
                    : unicode && SubStr(source, index, 1) == "{" ? "\A\{([0-9a-fA-F]+)\}" : "\A([0-9a-fA-F]{4})"
                if RegExMatch(SubStr(source, index), expression, &digits) {
                    if Integer("0x" . digits[1]) > 0x10FFFF
                        return ts_runtime_regexpSyntax("Invalid regular expression code point")
                    output .= "\x{" . digits[1] . "}"
                    index += digits.Len
                } else if unicode
                    return ts_runtime_regexpSyntax("Invalid hexadecimal regular expression escape")
                else
                    output .= escape
            } else if escape == "c" && !unicode {
                control := SubStr(source, index, 1)
                if RegExMatch(control, inside ? "^[a-zA-Z0-9_]$" : "^[a-zA-Z]$") {
                    output .= Format("\x{:02X}", Ord(control) & 31)
                    index++
                } else
                    output .= "\\c"
            } else if InStr("dDwWbBfnrtvc0123456789k", escape, true) ||
                InStr("^$\.*+?()[]{}|/", escape, true) || (inside && escape == "-") {
                if unicode && escape == "c" && !RegExMatch(SubStr(source, index, 1), "\A[A-Za-z]\z")
                    return ts_runtime_regexpSyntax("Invalid regular expression control escape")
                if unicode && ((inside && escape >= "1" && escape <= "9")
                    || escape == "0" && RegExMatch(SubStr(source, index, 1), "\A[0-9]\z"))
                    return ts_runtime_regexpSyntax("Invalid regular expression decimal escape")
                output .= escape == "0" && !RegExMatch(SubStr(source, index, 1), "\A[0-9]\z") ? "\x00" : "\" . escape
            } else if unicode
                return ts_runtime_regexpSyntax("Invalid regular expression identity escape")
            else
                output .= escape
            continue
        }
        if !inside && unit == "[" {
            if SubStr(source, index, 1) == "]" {
                output .= "(?!)"
                index++
                continue
            }
            if SubStr(source, index, 2) == "^]" {
                output .= "[\s\S]"
                index += 2
                continue
            }
            inside := true
        } else if inside && unit == "]"
            inside := false
        else if !inside {
            if unit == "." && !dotAll
                unit := "[^" . lineEnds . "]"
            else if multiline && unit == "^"
                unit := "(?:\A|(?<=[" . lineEnds . "]))"
            else if multiline && unit == "$"
                unit := "(?=\z|[" . lineEnds . "])"
            else if unit == "]" || unit == "}" {
                if unicode
                    return ts_runtime_regexpSyntax("Unexpected regular expression delimiter")
                unit := "\" . unit
            } else if unit == "{" {
                if RegExMatch(SubStr(source, index), "\A[0-9]+(?:,[0-9]*)?\}", &quantifier) {
                    output .= unit . quantifier[0]
                    index += quantifier.Len
                    continue
                }
                if unicode
                    return ts_runtime_regexpSyntax("Invalid regular expression quantifier")
                unit := "\{"
            }
        }
        output .= unit
    }
    return output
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
