export const intlNumberFormatRuntime = String.raw`ts_runtime_intlTranslateDigits(text, digits) {
    if digits != "" {
        width := StrLen(digits) // 10
        Loop 10
            text := StrReplace(text, String(A_Index - 1), SubStr(digits, (A_Index - 1) * width + 1, width))
    }
    return text
}

ts_runtime_intlDigitParts(parts, digits) {
    if digits != ""
        for part in parts
            part["value"] := ts_runtime_intlTranslateDigits(part["value"], digits)
    return parts
}

ts_runtime_intlFallbackDigits(system) {
    return ts_runtime_icuSupportsNumberingSystem(system) ? "" : ts_runtime_intlDigitSets().Get(system, "")
}

class ts_runtime_IntlDurationFormat {
    __New(locales := unset, options := unset, extra*) {
        requested := ts_runtime_intlLocaleList(locales ?? ts_runtime_undefined())
        settings := ts_runtime_intlOptions(options?)
        ts_runtime_intlLocaleMatcher(settings)
        system := ts_runtime_intlUnicodeOption(settings, "numberingSystem")
        ts_runtime_intlResolveNumberLocale(requested, "unum", system, &tag, &numbering)
        style := ts_runtime_intlChoice(settings, "style", "short", Map("long", 1, "short", 1, "narrow", 1, "digital", 1))
        this.Options := ts_runtime_RecordMap("locale", tag, "numberingSystem", numbering, "style", style)
    }
    ResolvedOptions(*) => this.Options.Clone()
}

ts_runtime_intlDurationFormatSupportedLocales(locales := unset, options := unset, extra*) {
    return ts_runtime_intlNumberFormatSupportedLocales(locales?, options?)
}

class ts_runtime_IntlNumberFormat {
    __New(locales := unset, options := unset, extra*) {
        requested := ts_runtime_intlLocaleList(locales ?? ts_runtime_undefined())
        settings := ts_runtime_intlOptions(options?)
        ts_runtime_intlLocaleMatcher(settings)
        system := ts_runtime_intlUnicodeOption(settings, "numberingSystem")
        locale := ts_runtime_intlResolveNumberLocale(requested, "unum", system, &tag, &numbering)
        fields := ts_runtime_RecordMap("locale", tag, "numberingSystem", numbering)
        skeleton := ts_runtime_intlNumberSkeleton(settings, fields)
        this.IndianCompact := fields["notation"] == "compact" && fields["style"] == "decimal"
            && fields["compactDisplay"] == "short" && RegExMatch(locale, "^en(_Latn)?_IN$")
        if this.IndianCompact {
            ; Older ICU uses the Western compact scale. Retain its ordinary
            ; decimal formatting and choose the compact exponent separately.
            skeleton := StrReplace(skeleton, " compact-short", "")
            if fields["roundingPriority"] == "morePrecision" && !RegExMatch(skeleton, " (precision-|[.@])")
                skeleton .= " precision-integer"
        }
        this.Digits := ts_runtime_intlFallbackDigits(numbering)
        if this.Digits != "" {
            skeleton := StrReplace(skeleton, "numbering-system/" . numbering, "numbering-system/latn")
        }
        this.Skeleton := skeleton
        this.LocaleId := locale
        this.Options := fields
        mode := fields["roundingMode"]
        this.Handle := ts_runtime_intlOpenNumberFormatter(locale, skeleton . ts_runtime_intlRoundingToken(mode, false))
        this.NegativeHandle := mode == "halfCeil" || mode == "halfFloor"
            ? ts_runtime_intlOpenNumberFormatter(locale, skeleton . ts_runtime_intlRoundingToken(mode, true)) : 0
    }

    __Delete() {
        if this.HasOwnProp("Handle") && this.Handle
            DllCall("icu\unumf_close", "Ptr", this.Handle, "CDecl")
        if this.HasOwnProp("SpecialHandle") && this.SpecialHandle
            DllCall("icu\unumf_close", "Ptr", this.SpecialHandle, "CDecl")
        if this.HasOwnProp("InfinityHandle")
            DllCall("icu\unumf_close", "Ptr", this.InfinityHandle, "CDecl")
        if this.HasOwnProp("PrecisionHandles") {
            for token, handle in this.PrecisionHandles
                DllCall("icu\unumf_close", "Ptr", handle, "CDecl")
        }
        if this.HasOwnProp("NegativeHandle") && this.NegativeHandle
            DllCall("icu\unumf_close", "Ptr", this.NegativeHandle, "CDecl")
    }

    ResolvedOptions(*) => this.Options.Clone()

    Format(value := unset, extra*) => this.FormatValue(value ?? ts_runtime_undefined(), false)

    FormatToParts(value := unset, extra*) => this.FormatValue(value ?? ts_runtime_undefined(), true)

    FormatRange(first := unset, last := unset, extra*) => this.Range(false, first?, last?)
    FormatRangeToParts(first := unset, last := unset, extra*) => this.Range(true, first?, last?)

    Range(parts, first := unset, last := unset) {
        if !IsSet(first) || !IsSet(last) || first == ts_runtime_undefined() || last == ts_runtime_undefined()
            throw TypeError("Number range endpoints are required")
        first := ts_runtime_intlNumberValue(first)
        last := ts_runtime_intlNumberValue(last)
        if ts_runtime_numberIsNaN(first) || ts_runtime_numberIsNaN(last)
            throw ts_runtime_RangeError("Invalid number range")
        status := 0
        static rangeApi := DllCall("GetProcAddress", "Ptr", ts_runtime_loadIcu(),
            "AStr", "unumrf_openForSkeletonWithCollapseAndIdentityFallback", "Ptr")
        if !rangeApi || this.IndianCompact
            return this.RangeFromParts(parts, first, last)
        skeleton := this.Skeleton . ts_runtime_intlRoundingToken(this.Options["roundingMode"], ts_runtime_intlNumberNegative(first))
        formatter := DllCall("icu\unumrf_openForSkeletonWithCollapseAndIdentityFallback", "WStr", skeleton, "Int", StrLen(skeleton),
            "Int", 0, "Int", 2, "AStr", this.LocaleId, "Ptr", 0, "Int*", &status, "CDecl Ptr")
        result := 0
        try {
            ts_runtime_intlCheck(status, "open a number range formatter")
            result := DllCall("icu\unumrf_openResult", "Int*", &status, "CDecl Ptr")
            ts_runtime_intlCheck(status, "allocate a number range")
            if Type(first) == "String" || Type(last) == "String" {
                a := Type(first) == "String" ? first : ts_runtime_numberString(first)
                b := Type(last) == "String" ? last : ts_runtime_numberString(last)
                DllCall("icu\unumrf_formatDecimalRange", "Ptr", formatter, "AStr", a, "Int", -1, "AStr", b, "Int", -1,
                    "Ptr", result, "Int*", &status, "CDecl")
            } else
                DllCall("icu\unumrf_formatDoubleRange", "Ptr", formatter, "Double", first, "Double", last,
                    "Ptr", result, "Int*", &status, "CDecl")
            formatted := DllCall("icu\unumrf_resultAsValue", "Ptr", result, "Int*", &status, "CDecl Ptr")
            text := ts_runtime_intlFormattedValueString(formatted, &status)
            if !parts
                return ts_runtime_intlTranslateDigits(text, this.Digits)
            fields := ts_runtime_intlFormattedNumberFields(formatted, StrLen(text))
            spans := ts_runtime_intlNumberRangeSpans(formatted, StrLen(text))
            return ts_runtime_intlDigitParts(ts_runtime_intlReadNumberParts(fields, text, first, this.Options["style"], spans, last), this.Digits)
        } finally {
            if result
                DllCall("icu\unumrf_closeResult", "Ptr", result, "CDecl")
            if formatter
                DllCall("icu\unumrf_close", "Ptr", formatter, "CDecl")
        }
    }

    ; Earlier Windows ICU releases provide single-value formatting but no unumrf.
    RangeFromParts(parts, first, last) {
        a := this.FormatValue(first, true)
        b := this.FormatValue(last, true)
        equal := a.Length == b.Length
        for i, part in a {
            if !equal || part["type"] != b[i]["type"] || part["value"] != b[i]["value"] {
                equal := false
                break
            }
        }
        output := []
        if equal {
            output.Push(ts_runtime_RecordMap("type", "approximatelySign", "value",
                ts_runtime_intlNumberSymbol(this.LocaleId, "symbols", "approximatelySign", "~"), "source", "shared"))
            for part in a {
                part.SetData("source", "shared")
                output.Push(part)
            }
        } else {
            pattern := ts_runtime_intlNumberSymbol(this.LocaleId, "miscPatterns", "range", "{0}–{1}")
            separator := StrReplace(StrReplace(pattern, "{0}"), "{1}")
            suffix := []
            while a.Length && b.Length && a[-1]["type"] == b[-1]["type"] && a[-1]["value"] == b[-1]["value"]
                && RegExMatch(a[-1]["type"], "^(currency|unit|literal|percentSign)$") {
                shared := a.Pop()
                b.Pop()
                shared.SetData("source", "shared")
                suffix.InsertAt(1, shared)
            }
            if a.Length > 1 && b.Length > 1 && a[1]["type"] == "plusSign" && b[1]["type"] == "plusSign" {
                while a.Length && b.Length && a[1]["type"] == b[1]["type"] && a[1]["value"] == b[1]["value"]
                    && RegExMatch(a[1]["type"], "^(plusSign|currency|literal)$") {
                    shared := a.RemoveAt(1)
                    b.RemoveAt(1)
                    shared.SetData("source", "shared")
                    output.Push(shared)
                }
            }
            if b.Length && RegExMatch(b[1]["type"], "^(minusSign|plusSign|currency)$") && Trim(separator) == separator
                separator := " " . separator . " "
            for part in a {
                part.SetData("source", "startRange")
                output.Push(part)
            }
            output.Push(ts_runtime_RecordMap("type", "literal", "value", separator, "source", "shared"))
            for part in b {
                part.SetData("source", "endRange")
                output.Push(part)
            }
            for part in suffix
                output.Push(part)
        }
        if parts
            return output
        text := ""
        for part in output
            text .= part["value"]
        return text
    }

    FormatValue(value, parts) {
        number := ts_runtime_intlNumberValue(value)
        if !this.IndianCompact || (number is Float && !ts_runtime_numberIsFinite(number))
            return this.FormatNumber(number, parts)

        ; Keep decimal and BigInt input exact by adjusting the decimal exponent.
        static powers := [0, 3, 5, 7, 10, 12], units := ["", "K", "L", "Cr", "KCr", "LCr"]
        decimal := number is String ? number : ts_runtime_numberString(number)
        RegExMatch(decimal, "^([+-]?)([0-9]*)(?:[.]([0-9]*))?(?:[Ee]([-+]?[0-9]+))?$", &pieces)
        digits := pieces[2] . pieces[3]
        first := RegExMatch(digits, "[1-9]")
        if !first || StrLen(pieces[4]) > 8
            return this.FormatNumber(number, parts)
        exponent := pieces[4] == "" ? 0 : Integer(pieces[4])
        magnitude := StrLen(pieces[2]) - first + exponent
        level := 1
        while level < powers.Length && powers[level + 1] <= magnitude
            level++
        Loop {
            power := powers[level]
            scaled := power ? pieces[1] . digits . "e" . (exponent - StrLen(pieces[3]) - power) : number
            fields := this.FormatNumber(scaled, true)
            if level == powers.Length
                break
            ; Rounding can carry into the next unit. Count significant integer
            ; digits after ICU rounding, excluding grouping and zero padding.
            width := 0
            for field in fields {
                if field["type"] != "integer"
                    continue
                text := field["value"]
                offset := 0
                while offset < StrLen(text) {
                    point := ts_runtime_stringMethod("codePointAt", text, Float(offset))
                    if width || (point != 0x3007 && DllCall("icu\u_charDigitValue", "Int", Integer(point), "CDecl Int") != 0)
                        width++
                    offset += point > 65535 ? 2 : 1
                }
            }
            if width <= powers[level + 1] - power
                break
            level++
        }
        if level > 1
            fields.Push(ts_runtime_RecordMap("type", "compact", "value", units[level]))
        if parts
            return fields
        text := ""
        for field in fields
            text .= field["value"]
        return text
    }

    FormatNumber(number, parts) {
        if ts_runtime_numberIsNaN(number) {
            ; ECMAScript formats NaN as unsigned even if its binary64 sign bit is set.
            positiveNaN := Buffer(8, 0)
            NumPut("UInt", 0x7FF80000, positiveNaN, 4)
            number := NumGet(positiveNaN, "Double")
        }
        handle := this.NegativeHandle && ts_runtime_intlNumberNegative(number) ? this.NegativeHandle : this.Handle
        if Type(number) == "Float" && !ts_runtime_numberIsFinite(number) {
            if !this.HasOwnProp("SpecialHandle") {
                skeleton := RegExReplace(this.Skeleton, " (scientific|engineering)\b", "")
                if this.Options["signDisplay"] == "exceptZero"
                    skeleton := StrReplace(StrReplace(skeleton, " sign-except-zero", ""), "-except-zero", "")
                this.SpecialHandle := ts_runtime_intlOpenNumberFormatter(this.LocaleId, skeleton)
            }
            handle := this.SpecialHandle
            if this.Options["signDisplay"] == "exceptZero" && !ts_runtime_numberIsNaN(number) {
                if !this.HasOwnProp("InfinityHandle") {
                    skeleton := RegExReplace(this.Skeleton, " (scientific|engineering)\b", "")
                    this.InfinityHandle := ts_runtime_intlOpenNumberFormatter(this.LocaleId, StrReplace(skeleton, "-except-zero", "-always"))
                }
                handle := this.InfinityHandle
            }
        } else if this.Options["roundingPriority"] != "auto" && (InStr(this.Skeleton, " precision-integer") || InStr(this.Skeleton, " ."))
            && ts_runtime_intlPreferSignificant(number, this.Options) {
            token := ts_runtime_intlRoundingToken(this.Options["roundingMode"], ts_runtime_intlNumberNegative(number))
            if !this.HasOwnProp("PrecisionHandles")
                this.PrecisionHandles := Map()
            if !this.PrecisionHandles.Has(token) {
                digits := ts_runtime_intlSignificantPrecision(this.Options["minimumSignificantDigits"], this.Options["maximumSignificantDigits"])
                skeleton := RegExReplace(this.Skeleton, " (precision-integer|[.][0#]+)", digits)
                this.PrecisionHandles[token] := ts_runtime_intlOpenNumberFormatter(this.LocaleId, skeleton . token)
            }
            handle := this.PrecisionHandles[token]
        }
        status := 0
        result := DllCall("icu\unumf_openResult", "Int*", &status, "CDecl Ptr")
        try {
            ts_runtime_intlCheck(status, "allocate a formatted number")
            if Type(number) == "String" {
                digits := number
                DllCall("icu\unumf_formatDecimal", "Ptr", handle, "AStr", digits, "Int", StrLen(digits),
                    "Ptr", result, "Int*", &status, "CDecl")
            } else
                DllCall("icu\unumf_formatDouble", "Ptr", handle, "Double", number,
                    "Ptr", result, "Int*", &status, "CDecl")
            ts_runtime_intlCheck(status, "format a number")
            text := ts_runtime_intlFormattedNumberString(result)
            strip := this.Options["trailingZeroDisplay"] == "stripIfInteger"
            sign := this.Options["signDisplay"]
            suppressNegativeZero := (sign == "negative" && ts_runtime_intlNumberNegative(number))
                || (sign == "exceptZero" && (Type(number) == "String" || number != 0 || ts_runtime_intlNumberNegative(number)))
            if !parts && !strip && !suppressNegativeZero
                return ts_runtime_intlTranslateDigits(text, this.Digits)
            fields := ts_runtime_intlNumberParts(result, text, number, this.Options["style"])
            if suppressNegativeZero && ts_runtime_intlNumberPartsAreZero(fields)
                return this.FormatNumber(0.0, parts)
            if strip
                ts_runtime_intlNumberStripZeros(fields)
            ts_runtime_intlDigitParts(fields, this.Digits)
            if parts
                return fields
            text := ""
            for part in fields
                text .= part["value"]
            return text
        } finally {
            if result
                DllCall("icu\unumf_closeResult", "Ptr", result, "CDecl")
        }
    }
}

ts_runtime_intlOpenNumberFormatter(locale, skeleton) {
    status := 0
    handle := DllCall("icu\unumf_openForSkeletonAndLocale", "WStr", skeleton, "Int", StrLen(skeleton),
        "AStr", locale, "Int*", &status, "CDecl Ptr")
    ts_runtime_intlCheck(status, "open a number formatter")
    return handle
}

ts_runtime_intlFormattedNumberString(result) {
    status := 0
    size := DllCall("icu\unumf_resultToString", "Ptr", result, "Ptr", 0, "Int", 0,
        "Int*", &status, "CDecl Int")
    if status != 15
        ts_runtime_intlCheck(status, "measure a formatted number")
    output := Buffer((size + 1) * 2)
    status := 0
    DllCall("icu\unumf_resultToString", "Ptr", result, "Ptr", output, "Int", size + 1,
        "Int*", &status, "CDecl Int")
    ts_runtime_intlCheck(status, "read a formatted number")
    return size ? StrGet(output, size, "UTF-16") : ""
}

ts_runtime_intlRoundingToken(mode, negative) {
    static roundings := Map("ceil", "ceiling", "floor", "floor", "expand", "up", "trunc", "down",
        "halfExpand", "half-up", "halfTrunc", "half-down", "halfEven", "half-even")
    if mode == "halfCeil" || mode == "halfFloor"
        return (mode == "halfCeil") != negative ? " rounding-mode-half-up" : " rounding-mode-half-down"
    return " rounding-mode-" . roundings[mode]
}

ts_runtime_intlNumberValue(value) {
    primitive := ts_runtime_toPrimitive(value, "number")
    if primitive is ts_runtime_BigInt
        return primitive.Digits
    if Type(primitive) == "String" {
        decimal := ts_runtime_trimNumber(primitive)
        if RegExMatch(decimal, "\A[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?\z")
            return decimal
    }
    return ts_runtime_primitiveToNumeric(primitive)
}

ts_runtime_intlNumberNegative(number) {
    return Type(number) == "String" ? SubStr(number, 1, 1) == "-" : ts_runtime_numberNegative(number)
}

ts_runtime_intlNumberParts(result, text, number, style) {
    length := StrLen(text)
    fields := Buffer(length + 1, 0)
    status := 0
    iterator := DllCall("icu\ufieldpositer_open", "Int*", &status, "CDecl Ptr")
    try {
        ts_runtime_intlCheck(status, "allocate number field iterator")
        DllCall("icu\unumf_resultGetAllFieldPositions", "Ptr", result, "Ptr", iterator, "Int*", &status, "CDecl")
        ts_runtime_intlCheck(status, "read number fields")
        while (field := DllCall("icu\ufieldpositer_next", "Ptr", iterator,
            "Int*", &first := 0, "Int*", &last := 0, "CDecl Int")) >= 0 {
            ts_runtime_intlMarkNumberField(fields, field, first, last)
        }
    } finally {
        if iterator
            DllCall("icu\ufieldpositer_close", "Ptr", iterator, "CDecl")
    }
    return ts_runtime_intlReadNumberParts(fields, text, number, style)
}

ts_runtime_intlMarkNumberField(fields, field, first, last) {
    ; ICU's integer range includes embedded grouping separators.
    Loop last - first {
        index := first + A_Index - 1
        if field != 0 || !NumGet(fields, index, "UChar")
            NumPut("UChar", field + 1, fields, index)
    }
}

ts_runtime_intlFormattedValueString(formatted, &status) {
    ts_runtime_intlCheck(status, "format an Intl value")
    address := DllCall("icu\ufmtval_getString", "Ptr", formatted, "Int*", &length := 0, "Int*", &status, "CDecl Ptr")
    ts_runtime_intlCheck(status, "read a formatted Intl value")
    return length ? StrGet(address, length, "UTF-16") : ""
}

ts_runtime_intlFormattedNumberFields(formatted, length) {
    fields := Buffer(length + 1, 0)
    status := 0
    iterator := DllCall("icu\ucfpos_open", "Int*", &status, "CDecl Ptr")
    try {
        ts_runtime_intlCheck(status, "allocate Intl field positions")
        DllCall("icu\ucfpos_constrainCategory", "Ptr", iterator, "Int", 2, "Int*", &status, "CDecl")
        while DllCall("icu\ufmtval_nextPosition", "Ptr", formatted, "Ptr", iterator, "Int*", &status, "CDecl Char") {
            field := DllCall("icu\ucfpos_getField", "Ptr", iterator, "Int*", &status, "CDecl Int")
            DllCall("icu\ucfpos_getIndexes", "Ptr", iterator,
                "Int*", &first := 0, "Int*", &last := 0, "Int*", &status, "CDecl")
            ts_runtime_intlMarkNumberField(fields, field, first, last)
        }
        ts_runtime_intlCheck(status, "read Intl field positions")
        return fields
    } finally {
        if iterator
            DllCall("icu\ucfpos_close", "Ptr", iterator, "CDecl")
    }
}

ts_runtime_intlNumberSymbol(locale, section, key, fallback) {
    status := 0
    bundle := DllCall("icu\ures_open", "Ptr", 0, "AStr", locale, "Int*", &status, "CDecl Ptr")
    try {
        for field in ["NumberElements", "latn", section] {
            if !bundle || status > 0
                return fallback
            child := DllCall("icu\ures_getByKey", "Ptr", bundle, "AStr", field, "Ptr", 0, "Int*", &status, "CDecl Ptr")
            DllCall("icu\ures_close", "Ptr", bundle, "CDecl")
            bundle := child
        }
        if !bundle || status > 0
            return fallback
        address := DllCall("icu\ures_getStringByKey", "Ptr", bundle, "AStr", key, "Int*", &size := 0,
            "Int*", &status, "CDecl Ptr")
        return address && status <= 0 ? StrGet(address, size, "UTF-16") : fallback
    } finally {
        if bundle
            DllCall("icu\ures_close", "Ptr", bundle, "CDecl")
    }
}

ts_runtime_intlNumberRangeSpans(formatted, length) {
    spans := Buffer(length + 1, 0)
    status := 0
    iterator := DllCall("icu\ucfpos_open", "Int*", &status, "CDecl Ptr")
    try {
        ts_runtime_intlCheck(status, "allocate range field positions")
        DllCall("icu\ucfpos_constrainCategory", "Ptr", iterator, "Int", 0x1002, "Int*", &status, "CDecl")
        while DllCall("icu\ufmtval_nextPosition", "Ptr", formatted, "Ptr", iterator, "Int*", &status, "CDecl Char") {
            field := DllCall("icu\ucfpos_getField", "Ptr", iterator, "Int*", &status, "CDecl Int")
            DllCall("icu\ucfpos_getIndexes", "Ptr", iterator,
                "Int*", &first := 0, "Int*", &last := 0, "Int*", &status, "CDecl")
            Loop last - first
                NumPut("UChar", field + 1, spans, first + A_Index - 1)
        }
        ts_runtime_intlCheck(status, "read number range spans")
        return spans
    } finally {
        if iterator
            DllCall("icu\ucfpos_close", "Ptr", iterator, "CDecl")
    }
}

ts_runtime_intlReadNumberParts(fields, text, number, style, spans := unset, last := unset) {
    length := StrLen(text)
    integer := "integer"
    negative := ts_runtime_intlNumberNegative(number)
    if Type(number) == "Float" && !ts_runtime_numberIsFinite(number) {
        integer := ts_runtime_numberIsNaN(number) ? "nan" : "infinity"
        if integer == "nan"
            negative := false
    }
    kinds := [integer, "fraction", "decimal", "exponentSeparator", "exponentMinusSign", "exponentInteger",
        "group", "currency", style == "unit" ? "unit" : "percentSign", "literal",
        negative ? "minusSign" : "plusSign", "unit", "compact", "approximatelySign"]
    parts := []
    start := 0
    while start < length {
        field := NumGet(fields, start, "UChar")
        finish := start + 1
        source := IsSet(spans) ? NumGet(spans, start, "UChar") : 0
        while finish < length && NumGet(fields, finish, "UChar") == field
            && (!IsSet(spans) || NumGet(spans, finish, "UChar") == source)
            finish++
        typeName := kinds.Get(field ? field : 10, "literal")
        if source == 2 {
            if field == 11
                typeName := ts_runtime_intlNumberNegative(last) ? "minusSign" : "plusSign"
            if field == 1
                typeName := Type(last) == "Float" && !ts_runtime_numberIsFinite(last) ? "infinity" : "integer"
        }
        part := ts_runtime_RecordMap("type", typeName, "value", SubStr(text, start + 1, finish - start))
        if IsSet(spans)
            part.SetData("source", source == 1 ? "startRange" : source == 2 ? "endRange" : "shared")
        parts.Push(part)
        start := finish
    }
    return parts
}

ts_runtime_intlNumberStripZeros(parts) {
    for index, part in parts {
        if part["type"] != "fraction"
            continue
        if ts_runtime_intlNumberZeroDigits(part["value"])
            parts.RemoveAt(index - 1, 2)
        return
    }
}

ts_runtime_intlNumberPartsAreZero(parts) {
    for part in parts {
        kind := part["type"]
        if kind == "infinity" || kind == "nan" ||
            (kind == "integer" || kind == "fraction") && !ts_runtime_intlNumberZeroDigits(part["value"])
            return false
    }
    return true
}

ts_runtime_intlNumberZeroDigits(digits) {
    offset := 0
    while offset < StrLen(digits) {
        digit := ts_runtime_stringMethod("codePointAt", digits, Float(offset))
        if DllCall("icu\u_charDigitValue", "Int", Integer(digit), "CDecl Int") != 0
            return false
        offset += digit >= 0x10000 ? 2 : 1
    }
    return true
}

ts_runtime_intlNumberFormatSupportedLocales(locales := unset, options := unset, extra*) {
    return ts_runtime_intlSupported(locales ?? ts_runtime_undefined(), ts_runtime_intlAvailable("unum"), options?)
}

ts_runtime_intlNumericString(value, locales := unset, options := unset, extra*) {
    return ts_runtime_IntlNumberFormat(locales?, options?).Format(value)
}

ts_runtime_intlNumberSkeleton(options, fields) {
    static styles := Map("decimal", "", "percent", " percent scale/100", "currency", "", "unit", "")
    static notations := Map("standard", "", "scientific", " scientific", "engineering", " engineering", "compact", "")
    static signs := Map("auto", "", "negative", "", "never", "-never", "always", "-always", "exceptZero", "-except-zero")
    static grouping := Map("auto", "", "min2", " group-min2", "always", " group-on-aligned")
    style := ts_runtime_intlChoice(options, "style", "decimal", styles)
    fields.SetData("style", style)
    skeleton := "numbering-system/" . fields["numberingSystem"] . styles[style]
    skeleton .= ts_runtime_intlNumberUnit(style, options, fields, &minimum, &maximum, &accounting)
    notation := ts_runtime_intlChoice(options, "notation", "standard", notations)
    if style == "currency" && notation != "standard" {
        minimum := 0
        maximum := 3
    }
    integer := ts_runtime_intlNumberDigits(ts_runtime_intlOption(options, "minimumIntegerDigits", 1.0),
        "minimumIntegerDigits", 1, 1, 21)
    fields.SetData("minimumIntegerDigits", Float(integer))
    if integer > 1
        skeleton .= " integer-width/+" . ts_runtime_zeroes(integer)
    rounding := ts_runtime_RecordMap()
    skeleton .= ts_runtime_intlNumberPrecision(options, fields, rounding, minimum, maximum, notation) . notations[notation]
    compact := ts_runtime_intlChoice(options, "compactDisplay", "short", Map("short", true, "long", true))
    defaultGrouping := notation == "compact" ? "min2" : "auto"
    group := ts_runtime_intlOption(options, "useGrouping", defaultGrouping)
    if Type(group) == "Integer" && group
        group := "always"
    else if !ts_runtime_truthy(group)
        group := false
    else {
        group := ts_runtime_stringCoerce(group)
        if group == "true" || group == "false"
            group := defaultGrouping
    }
    if group != false && !grouping.Has(group)
        throw ts_runtime_RangeError("Invalid Intl useGrouping")
    fields.SetData("useGrouping", group)
    skeleton .= group == false ? " group-off" : grouping[group]
    fields.SetData("notation", notation)
    if notation == "compact" {
        fields.SetData("compactDisplay", compact)
        skeleton .= " compact-" . compact
    }
    sign := ts_runtime_intlChoice(options, "signDisplay", "auto", signs)
    fields.SetData("signDisplay", sign)
    fields.SetData("roundingIncrement", rounding["increment"])
    fields.SetData("roundingMode", rounding["mode"])
    fields.SetData("roundingPriority", rounding["priority"])
    fields.SetData("trailingZeroDisplay", rounding["trailingZeros"])
    if accounting && sign != "never"
        skeleton .= " sign-accounting" . signs[sign]
    else if signs[sign] != ""
        skeleton .= " sign" . signs[sign]
    return skeleton
}

ts_runtime_intlNumberUnit(style, options, fields, &minimum, &maximum, &accounting) {
    minimum := 0
    maximum := style == "percent" ? 0 : 3
    accounting := false
    undefined := ts_runtime_undefined()
    currency := ts_runtime_intlOption(options, "currency", undefined)
    if currency == undefined {
        if style == "currency"
            throw TypeError("Intl.NumberFormat requires a currency code")
    } else {
        currency := ts_runtime_stringCoerce(currency)
        if !RegExMatch(currency, "\A[A-Za-z]{3}\z")
            throw ts_runtime_RangeError("Invalid currency code")
        currency := StrUpper(currency)
    }
    currencyWidths := Map("symbol", "", "narrowSymbol", " unit-width-narrow", "code", " unit-width-iso-code", "name", " unit-width-full-name")
    currencyDisplay := ts_runtime_intlChoice(options, "currencyDisplay", "symbol", currencyWidths)
    sign := ts_runtime_intlChoice(options, "currencySign", "standard", Map("standard", false, "accounting", true))
    unit := ts_runtime_intlOption(options, "unit", undefined)
    unitToken := ""
    if unit == undefined {
        if style == "unit"
            throw TypeError("Intl.NumberFormat requires a unit")
    } else {
        unit := ts_runtime_stringCoerce(unit)
        names := StrSplit(unit, "-per-",, 3)
        if names.Length > 2
            throw ts_runtime_RangeError("Invalid measurement unit")
        unitToken := " measure-unit/" . ts_runtime_intlMeasureUnit(names[1])
        if names.Length == 2
            unitToken .= " per-measure-unit/" . ts_runtime_intlMeasureUnit(names[2])
    }
    unitWidths := Map("short", "", "narrow", " unit-width-narrow", "long", " unit-width-full-name")
    unitDisplay := ts_runtime_intlChoice(options, "unitDisplay", "short", unitWidths)
    if style == "currency" {
        fields.SetData("currency", currency)
        fields.SetData("currencyDisplay", currencyDisplay)
        fields.SetData("currencySign", sign)
        accounting := sign == "accounting"
        status := 0
        digits := DllCall("icu\ucurr_getDefaultFractionDigits", "WStr", currency, "Int*", &status, "CDecl Int")
        minimum := maximum := status > 0 ? 2 : digits
        return " currency/" . currency . currencyWidths[currencyDisplay]
    }
    if style == "unit" {
        fields.SetData("unit", unit)
        fields.SetData("unitDisplay", unitDisplay)
        return unitToken . unitWidths[unitDisplay]
    }
    return ""
}

ts_runtime_intlMeasureUnit(name) {
    units := ts_runtime_intlUnits()
    if !units.Has(name)
        throw ts_runtime_RangeError("Invalid measurement unit")
    return units[name] . "-" . name
}

ts_runtime_intlNumberPrecision(options, fields, roundingOptions, defaultMin, defaultMax, notation) {
    undefined := ts_runtime_undefined()
    minFraction := ts_runtime_intlOption(options, "minimumFractionDigits", undefined)
    maxFraction := ts_runtime_intlOption(options, "maximumFractionDigits", undefined)
    minSignificant := ts_runtime_intlOption(options, "minimumSignificantDigits", undefined)
    maxSignificant := ts_runtime_intlOption(options, "maximumSignificantDigits", undefined)
    increment := ts_runtime_intlNumberDigits(ts_runtime_intlOption(options, "roundingIncrement", undefined),
        "roundingIncrement", 1, 1, 5000)
    static increments := Map(1, true, 2, true, 5, true, 10, true, 20, true, 25, true, 50, true, 100, true,
        200, true, 250, true, 500, true, 1000, true, 2000, true, 2500, true, 5000, true)
    if !increments.Has(increment)
        throw ts_runtime_RangeError("Invalid Intl roundingIncrement")
    static modes := Map("ceil", true, "floor", true, "expand", true, "trunc", true, "halfCeil", true,
        "halfFloor", true, "halfExpand", true, "halfTrunc", true, "halfEven", true)
    rounding := ts_runtime_intlChoice(options, "roundingMode", "halfExpand", modes)
    priority := ts_runtime_intlChoice(options, "roundingPriority", "auto",
        Map("auto", true, "morePrecision", true, "lessPrecision", true))
    trailingZeros := ts_runtime_intlChoice(options, "trailingZeroDisplay", "auto", Map("auto", true, "stripIfInteger", true))
    roundingOptions.SetData("increment", Float(increment))
    roundingOptions.SetData("mode", rounding)
    roundingOptions.SetData("priority", priority)
    roundingOptions.SetData("trailingZeros", trailingZeros)
    if increment != 1 {
        if priority != "auto" || minSignificant != undefined || maxSignificant != undefined
            throw TypeError("A rounding increment requires fraction digits")
        defaultMax := defaultMin
    }
    if priority != "auto" || minSignificant != undefined || maxSignificant != undefined {
        minimum := ts_runtime_intlNumberDigits(minSignificant, "minimumSignificantDigits", 1, 1, 21)
        maximum := ts_runtime_intlNumberDigits(maxSignificant, "maximumSignificantDigits", 21, minimum, 21)
        fields.SetData("minimumSignificantDigits", Float(minimum))
        fields.SetData("maximumSignificantDigits", Float(maximum))
        if priority == "auto"
            return ts_runtime_intlSignificantPrecision(minimum, maximum)
    }
    if priority == "auto" && notation == "compact" && minFraction == undefined && maxFraction == undefined {
        fields.SetData("minimumFractionDigits", Float(0))
        fields.SetData("maximumFractionDigits", Float(0))
        fields.SetData("minimumSignificantDigits", Float(1))
        fields.SetData("maximumSignificantDigits", Float(2))
        roundingOptions.SetData("priority", "morePrecision")
        return ""
    }
    minimum := ts_runtime_intlNumberDigits(minFraction, "minimumFractionDigits", defaultMin, 0, 100)
    maximum := ts_runtime_intlNumberDigits(maxFraction, "maximumFractionDigits", Max(minimum, defaultMax), 0, 100)
    if minFraction == undefined
        minimum := Min(minimum, maximum)
    if minimum > maximum
        throw ts_runtime_RangeError("Invalid Intl fraction digit range")
    fields.SetData("minimumFractionDigits", Float(minimum))
    fields.SetData("maximumFractionDigits", Float(maximum))
    if increment != 1 {
        if minimum != maximum
            throw ts_runtime_RangeError("A rounding increment requires equal fraction digit limits")
        digits := String(increment)
        if minimum {
            digits := ts_runtime_zeroes(Max(0, minimum + 1 - StrLen(digits))) . digits
            decimal := StrLen(digits) - minimum
            digits := SubStr(digits, 1, decimal) . "." . SubStr(digits, decimal + 1)
        }
        return " precision-increment/" . digits
    }
    return maximum ? " ." . ts_runtime_zeroes(minimum) . StrReplace(ts_runtime_zeroes(maximum - minimum), "0", "#")
        : " precision-integer"
}

ts_runtime_intlSignificantPrecision(minimum, maximum) {
    return " " . StrReplace(ts_runtime_zeroes(minimum), "0", "@")
        . StrReplace(ts_runtime_zeroes(maximum - minimum), "0", "#")
}

ts_runtime_intlPreferSignificant(number, options) {
    text := Type(number) == "String" ? number : ts_runtime_numberString(number)
    RegExMatch(text, "^[-+]?([0-9]*)(?:[.]([0-9]*))?(?:[Ee]([-+]?[0-9]+))?$", &pieces)
    first := RegExMatch(pieces[1] . pieces[2], "[1-9]")
    magnitude := first ? StrLen(pieces[1]) - first + (pieces[3] == "" ? 0 : Integer(pieces[3])) : 0
    if first && options["style"] == "percent"
        magnitude += 2
    if options["notation"] == "scientific"
        magnitude := 0
    if options["notation"] == "engineering"
        magnitude -= 3 * Floor(magnitude / 3)
    difference := magnitude + 1 - options["maximumSignificantDigits"] + options["maximumFractionDigits"]
    return options["roundingPriority"] == "morePrecision" ? difference <= 0 : difference > 0
}

ts_runtime_intlNumberDigits(value, name, fallback, lower, upper) {
    if value == ts_runtime_undefined()
        return fallback
    value := ts_runtime_toNumeric(value)
    if value is ts_runtime_BigInt
        throw TypeError("Cannot convert BigInt to Number")
    if Type(value) != "Float" || !ts_runtime_numberIsFinite(value) || value < lower || value > upper
        throw ts_runtime_RangeError("Invalid Intl " . name)
    return Floor(value)
}

ts_runtime_intlResolveNumberLocale(requested, service, system, &tag, &numbering) {
    base := ts_runtime_intlResolveList(requested, ts_runtime_intlAvailable(service), &matched)
    extension := matched ? ts_runtime_intlLocaleKeyword(matched.Id, "numbers") : ""
    if !ts_runtime_intlSupportsNumberingSystem(extension)
        extension := ""
    explicit := system != ts_runtime_undefined() && ts_runtime_intlSupportsNumberingSystem(system)
    numbering := explicit ? system : extension != "" ? extension : ts_runtime_intlNumberingSystem(base)
    tag := ts_runtime_intlLanguageTag(base)
    if extension != "" && (!explicit || system == extension)
        tag .= "-u-nu-" . extension
    if !ts_runtime_intlAvailable(service).Has(base) && RegExMatch(base, "^[a-z]+_([A-Z]{2}|[0-9]{3})$")
        return ts_runtime_intlLocalePart(base, "addLikelySubtags")
    return base
}

ts_runtime_intlSupportsNumberingSystem(system) {
    return ts_runtime_intlDigitSets().Has(system) || ts_runtime_icuSupportsNumberingSystem(system)
}

ts_runtime_icuSupportsNumberingSystem(system) {
    if system == "" || system != StrLower(system)
        return false
    status := 0
    handle := DllCall("icu\unumsys_openByName", "AStr", system, "Int*", &status, "CDecl Ptr")
    if !handle
        return false
    try return !DllCall("icu\unumsys_isAlgorithmic", "Ptr", handle, "CDecl Char")
    finally DllCall("icu\unumsys_close", "Ptr", handle, "CDecl")
}

ts_runtime_intlNumberingSystem(locale) {
    status := 0
    handle := DllCall("icu\unumsys_open", "AStr", locale, "Int*", &status, "CDecl Ptr")
    try {
        ts_runtime_intlCheck(status, "read the locale numbering system")
        return StrGet(DllCall("icu\unumsys_getName", "Ptr", handle, "CDecl Ptr"), "UTF-8")
    } finally {
        if handle
            DllCall("icu\unumsys_close", "Ptr", handle, "CDecl")
    }
}`
