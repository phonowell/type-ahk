export const intlCollatorRuntime = String.raw`class ts_runtime_IntlCollator {
    __New(locales := unset, options := unset, extra*) {
        requested := ts_runtime_intlLocaleList(locales ?? ts_runtime_undefined())
        settings := ts_runtime_intlOptions(options?)
        this.Usage := ts_runtime_intlChoice(settings, "usage", "sort", Map("sort", true, "search", true))
        ts_runtime_intlLocaleMatcher(settings)
        undefined := ts_runtime_undefined()
        collation := ts_runtime_intlUnicodeOption(settings, "collation")
        numeric := ts_runtime_intlOption(settings, "numeric", undefined)
        first := Map("false", 16, "lower", 24, "upper", 25)
        caseFirst := ts_runtime_intlOption(settings, "caseFirst", undefined)
        if caseFirst != undefined {
            caseFirst := ts_runtime_stringCoerce(caseFirst)
            if ts_runtime_stringHasNul(&caseFirst) || !first.Has(caseFirst)
                throw ts_runtime_RangeError("Invalid Intl caseFirst")
        }
        id := ts_runtime_intlResolveList(requested, ts_runtime_intlAvailable("ucol"), &matched)
        keywords := matched ? matched.Keywords : Map()
        extension := ""
        this.Locale := ts_runtime_intlLanguageTag(id)
        this.Collation := "default"
        if this.Usage == "search"
            id .= "@collation=search"
        else if collation != undefined || keywords.Has("co") {
            available := ts_runtime_intlCollations(id)
            co := keywords.Get("co", "")
            if collation != undefined && available.Has(collation)
                this.Collation := collation
            else if available.Has(co)
                this.Collation := co
            if this.Collation != "default" {
                id .= "@collation=" . available[this.Collation]
                if this.Collation == co
                    extension .= "-co-" . co
            }
        }
        kf := keywords.Get("kf", "")
        this.CaseFirst := caseFirst != undefined ? caseFirst : first.Has(kf) ? kf : "false"
        if kf == this.CaseFirst
            extension .= "-kf-" . kf
        kn := keywords.Get("kn", "missing")
        this.Numeric := numeric == undefined ? kn == "" : ts_runtime_truthy(numeric)
        if kn == "" && this.Numeric
            extension .= "-kn"
        else if kn == "false" && !this.Numeric
            extension .= "-kn-false"
        this.Sensitivity := ts_runtime_intlChoice(settings, "sensitivity", "variant",
            Map("base", true, "accent", true, "case", true, "variant", true))
        this.IgnorePunctuation := ts_runtime_truthy(ts_runtime_intlOption(settings, "ignorePunctuation", !!RegExMatch(this.Locale, "^th(-|$)")))
        if extension != ""
            this.Locale .= "-u" . extension
        status := 0
        this.Handle := DllCall("icu\ucol_open", "AStr", id, "Int*", &status, "CDecl Ptr")
        ts_runtime_intlCheck(status, "open a collator")
        DllCall("icu\ucol_setAttribute", "Ptr", this.Handle, "Int", 4, "Int", 17, "Int*", &status, "CDecl")
        strengths := Map("base", 0, "accent", 1, "case", 0, "variant", 2)
        DllCall("icu\ucol_setStrength", "Ptr", this.Handle, "Int", strengths[this.Sensitivity], "CDecl")
        DllCall("icu\ucol_setAttribute", "Ptr", this.Handle, "Int", 3, "Int", this.Sensitivity == "case" ? 17 : 16,
            "Int*", &status, "CDecl")
        DllCall("icu\ucol_setAttribute", "Ptr", this.Handle, "Int", 7, "Int", this.Numeric ? 17 : 16,
            "Int*", &status, "CDecl")
        DllCall("icu\ucol_setAttribute", "Ptr", this.Handle, "Int", 1, "Int", this.IgnorePunctuation ? 20 : 21,
            "Int*", &status, "CDecl")
        DllCall("icu\ucol_setAttribute", "Ptr", this.Handle, "Int", 2, "Int", first[this.CaseFirst],
            "Int*", &status, "CDecl")
        ts_runtime_intlCheck(status, "configure a collator")
    }

    __Delete() {
        if this.HasOwnProp("Handle") && this.Handle
            DllCall("icu\ucol_close", "Ptr", this.Handle, "CDecl")
    }

    Compare(left := unset, right := unset, extra*) {
        first := ts_runtime_stringCoerce(left ?? ts_runtime_undefined())
        last := ts_runtime_stringCoerce(right ?? ts_runtime_undefined())
        return Float(DllCall("icu\ucol_strcoll", "Ptr", this.Handle, "Ptr", StrPtr(first), "Int", StrLen(first),
            "Ptr", StrPtr(last), "Int", StrLen(last), "CDecl Int"))
    }

    ResolvedOptions(*) => ts_runtime_RecordMap("locale", this.Locale,
        "usage", this.Usage, "sensitivity", this.Sensitivity, "ignorePunctuation", this.IgnorePunctuation,
        "collation", this.Collation, "numeric", this.Numeric, "caseFirst", this.CaseFirst)
}

ts_runtime_intlCollations(id) {
    status := 0
    list := DllCall("icu\ucol_getKeywordValuesForLocale", "AStr", "collation", "AStr", id, "Char", 0,
        "Int*", &status, "CDecl Ptr")
    values := Map()
    try {
        ts_runtime_intlCheck(status, "open locale collations")
        while address := DllCall("icu\uenum_next", "Ptr", list, "Ptr", 0, "Int*", &status, "CDecl Ptr") {
            value := StrGet(address, "UTF-8")
            key := ts_runtime_intlCanonicalValue("collation", value)
            if key != ""
                values[key] := value
        }
        ts_runtime_intlCheck(status, "read locale collations")
        return values
    } finally {
        if list
            DllCall("icu\uenum_close", "Ptr", list, "CDecl")
    }
}

ts_runtime_intlCollatorSupportedLocales(locales := unset, options := unset, extra*) {
    return ts_runtime_intlSupported(locales ?? ts_runtime_undefined(), ts_runtime_intlAvailable("ucol"), options?)
}

ts_runtime_intlCompare(receiver, compared := unset, locales := unset, options := unset, extra*) {
    return ts_runtime_IntlCollator(locales?, options?).Compare(receiver, compared?)
}`

export const intlCaseRuntime = String.raw`ts_runtime_intlCase(upper, receiver, locales := unset, extra*) {
    text := ts_runtime_stringCoerce(receiver)
    requested := ts_runtime_intlLocaleList(locales ?? ts_runtime_undefined())
    ts_runtime_loadIcu()
    id := requested.Length ? requested[1].Id : StrGet(DllCall("icu\uloc_getDefault", "CDecl Ptr"), "UTF-8")
    entry := upper ? "icu\u_strToUpper" : "icu\u_strToLower"
    capacity := Max(1, StrLen(text) + 1)
    status := 0
    Loop {
        output := Buffer(capacity * 2)
        size := DllCall(entry, "Ptr", output, "Int", capacity, "Ptr", StrPtr(text), "Int", StrLen(text),
            "AStr", id, "Int*", &status, "CDecl Int")
        if status != 15 {
            ts_runtime_intlCheck(status, "apply locale-sensitive case conversion")
            return size ? StrGet(output, size, "UTF-16") : ""
        }
        capacity := size + 1
        status := 0
    }
}`

export const intlPluralRulesRuntime = String.raw`class ts_runtime_IntlPluralRules {
    __New(locales := unset, options := unset, extra*) {
        requested := ts_runtime_intlLocaleList(locales ?? ts_runtime_undefined())
        settings := ts_runtime_intlOptions(options?)
        ts_runtime_intlLocaleMatcher(settings)
        this.LocaleId := ts_runtime_intlResolveList(requested, ts_runtime_intlAvailable("uloc"))
        types := Map("cardinal", 0, "ordinal", 1)
        this.Type := ts_runtime_intlChoice(settings, "type", "cardinal", types)
        fields := ts_runtime_RecordMap("locale", ts_runtime_intlLanguageTag(this.LocaleId), "type", this.Type)
        notation := ts_runtime_intlChoice(settings, "notation", "standard",
            Map("standard", true, "scientific", true, "engineering", true, "compact", true))
        compact := ts_runtime_intlChoice(settings, "compactDisplay", "short", Map("short", true, "long", true))
        fields.SetData("notation", notation)
        if notation == "compact"
            fields.SetData("compactDisplay", compact)
        integer := ts_runtime_intlNumberDigits(ts_runtime_intlOption(settings, "minimumIntegerDigits", ts_runtime_undefined()),
            "minimumIntegerDigits", 1, 1, 21)
        fields.SetData("minimumIntegerDigits", Float(integer))
        rounding := ts_runtime_RecordMap()
        precision := ts_runtime_intlNumberPrecision(settings, fields, rounding, 0, 3, notation)
        fields.SetData("pluralCategories", [])
        fields.SetData("roundingIncrement", rounding["increment"])
        fields.SetData("roundingMode", rounding["mode"])
        fields.SetData("roundingPriority", rounding["priority"])
        fields.SetData("trailingZeroDisplay", rounding["trailingZeros"])
        this.Options := fields
        this.Skeleton := "integer-width/+" . ts_runtime_zeroes(integer) . precision . " group-off"
        this.Formatters := Map()
        this.Rules := ts_runtime_intlPluralRuleData(this.LocaleId, this.Type)
        status := 0
        this.Handle := DllCall("icu\uplrules_openForType", "AStr", this.LocaleId, "Int", types[this.Type],
            "Int*", &status, "CDecl Ptr")
        ts_runtime_intlCheck(status, "open plural rules")
    }

    __Delete() {
        if this.HasOwnProp("Handle") && this.Handle
            DllCall("icu\uplrules_close", "Ptr", this.Handle, "CDecl")
        if this.HasOwnProp("Formatters") {
            for rounding, handle in this.Formatters
                DllCall("icu\unumf_close", "Ptr", handle, "CDecl")
        }
    }

    ResolvedOptions(*) {
        status := 0
        keywords := DllCall("icu\uplrules_getKeywords", "Ptr", this.Handle, "Int*", &status, "CDecl Ptr")
        available := Map()
        try {
            ts_runtime_intlCheck(status, "read plural rule categories")
            while address := DllCall("icu\uenum_next", "Ptr", keywords, "Ptr", 0, "Int*", &status, "CDecl Ptr")
                available[StrGet(address, "UTF-8")] := true
            ts_runtime_intlCheck(status, "enumerate plural rule categories")
        } finally {
            if keywords
                DllCall("icu\uenum_close", "Ptr", keywords, "CDecl")
        }
        for category in this.Rules
            available[category] := true
        categories := []
        for category in ["zero", "one", "two", "few", "many", "other"] {
            if available.Has(category)
                categories.Push(category)
        }
        fields := this.Options.Clone()
        fields.SetData("pluralCategories", categories)
        return fields
    }

    Select(value := unset, extra*) {
        return this.SelectNumber(ts_runtime_intlPluralNumber(value ?? ts_runtime_undefined()), &text)
    }

    SelectNumber(number, &text) {
        text := ts_runtime_toString(number)
        if !ts_runtime_numberIsFinite(number)
            return "other"
        rounding := ts_runtime_intlRoundingToken(this.Options["roundingMode"], ts_runtime_numberNegative(number))
        if !this.Formatters.Has(rounding)
            this.Formatters[rounding] := ts_runtime_intlOpenNumberFormatter("en", this.Skeleton . rounding)
        status := 0
        result := DllCall("icu\unumf_openResult", "Int*", &status, "CDecl Ptr")
        try {
            ts_runtime_intlCheck(status, "allocate a formatted plural value")
            DllCall("icu\unumf_formatDouble", "Ptr", this.Formatters[rounding], "Double", number,
                "Ptr", result, "Int*", &status, "CDecl")
            ts_runtime_intlCheck(status, "format a plural value")
            text := LTrim(ts_runtime_intlFormattedNumberString(result), "-")
            if this.Options["trailingZeroDisplay"] == "stripIfInteger" && RegExMatch(text, "\.0+$")
                text := SubStr(text, 1, InStr(text, ".") - 1)
            exponent := 0
            if this.Options["notation"] == "compact" && Abs(number) >= 1000 {
                ; Decimal compact formats use powers of 1000 in the Romance
                ; locales whose cardinal rules depend on the compact exponent.
                exponent := 3 * Floor(Log(Abs(number)) / 3)
            }
            return ts_runtime_intlSelectPlural(this.Rules, text, exponent)
        } finally {
            if result
                DllCall("icu\unumf_closeResult", "Ptr", result, "CDecl")
        }
    }

    SelectRange(start := unset, finish := unset, extra*) {
        undefined := ts_runtime_undefined()
        if !IsSet(start) || !IsSet(finish) || start == undefined || finish == undefined
            throw TypeError("Intl.PluralRules.selectRange requires two numbers")
        first := ts_runtime_intlPluralNumber(start)
        last := ts_runtime_intlPluralNumber(finish)
        if ts_runtime_numberIsNaN(first) || ts_runtime_numberIsNaN(last)
            throw ts_runtime_RangeError("Invalid plural range")
        category := this.SelectNumber(first, &firstText)
        this.SelectNumber(last, &lastText)
        if firstText == lastText
            return category
        rounding := ts_runtime_intlRoundingToken(this.Options["roundingMode"], ts_runtime_numberNegative(first))
        return ts_runtime_intlPluralRange(this.Handle, this.LocaleId, this.Skeleton . rounding, first, last)
    }
}

ts_runtime_intlPluralNumber(value) {
    number := ts_runtime_toNumeric(value)
    if Type(number) != "Float"
        throw TypeError("Intl.PluralRules expects a Number")
    return number
}

ts_runtime_intlPluralRuleData(locale, type) {
    static cache := Map()
    key := locale . "/" . type
    if cache.Has(key)
        return cache[key]
    status := 0
    data := DllCall("icu\ures_openDirect", "Ptr", 0, "AStr", "plurals", "Int*", &status, "CDecl Ptr")
    locales := sets := rules := 0
    categories := Map()
    try {
        ts_runtime_intlCheck(status, "open plural rule data")
        locales := DllCall("icu\ures_getByKey", "Ptr", data, "AStr", type == "ordinal" ? "locales_ordinals" : "locales",
            "Ptr", 0, "Int*", &status, "CDecl Ptr")
        sets := DllCall("icu\ures_getByKey", "Ptr", data, "AStr", "rules", "Ptr", 0, "Int*", &status, "CDecl Ptr")
        ts_runtime_intlCheck(status, "open plural rule tables")
        Loop {
            id := locale == "" ? "root" : locale
            name := ts_runtime_intlResourceString(locales, id)
            if name != "" || id == "root"
                break
            separator := InStr(locale, "_", true, -1)
            locale := separator ? SubStr(locale, 1, separator - 1) : ""
        }
        if name != "" {
            rules := DllCall("icu\ures_getByKey", "Ptr", sets, "AStr", name, "Ptr", 0, "Int*", &status, "CDecl Ptr")
            ts_runtime_intlCheck(status, "open locale plural rules")
            for category in ["zero", "one", "two", "few", "many"] {
                description := StrSplit(ts_runtime_intlResourceString(rules, category), "@",, 2)
                if description.Length && (rule := Trim(description[1])) != ""
                    categories[category] := StrSplit(rule, " or ")
            }
        }
    } finally {
        for resource in [rules, sets, locales, data] {
            if resource
                DllCall("icu\ures_close", "Ptr", resource, "CDecl")
        }
    }
    ; Older ICU releases predate the CLDR cardinal rule for millions.
    if type == "cardinal" && !categories.Has("many") && RegExMatch(locale, "^(ca|es|fr|it|pt)(_|$)")
        categories["many"] := ["e = 0 and i != 0 and i % 1000000 = 0 and v = 0", "e != 0..5"]
    cache[key] := categories
    return categories
}

ts_runtime_intlResourceString(resource, key) {
    status := 0
    address := DllCall("icu\ures_getStringByKey", "Ptr", resource, "AStr", key,
        "Int*", &length := 0, "Int*", &status, "CDecl Ptr")
    return status <= 0 && length ? StrGet(address, length, "UTF-16") : ""
}

ts_runtime_intlSelectPlural(rules, text, exponent := 0) {
    digits := StrSplit(text, ".",, 2)
    fraction := digits.Length == 2 ? digits[2] : ""
    trimmed := RTrim(fraction, "0")
    operands := Map("i", digits[1], "n", digits[1], "v", String(StrLen(fraction)), "w", String(StrLen(trimmed)),
        "f", fraction, "t", trimmed, "c", String(exponent), "e", String(exponent))
    for category, alternatives in rules {
        for alternative in alternatives {
            matches := true
            for relation in StrSplit(alternative, " and ") {
                if !ts_runtime_intlPluralRelation(relation, operands, trimmed != "") {
                    matches := false
                    break
                }
            }
            if matches
                return category
        }
    }
    return "other"
}

ts_runtime_intlPluralRelation(relation, operands, fractional) {
    if !RegExMatch(relation, "^([nivwftce])(?: % ([0-9]+))? (!?=) ([0-9., ]+)$", &match)
        return false
    operand := operands[match[1]]
    equal := false
    if match[1] != "n" || !fractional {
        value := 0.0
        if match[2] != "" {
            divisor := Integer(match[2])
            for digit in StrSplit(operand)
                value := Mod(value * 10 + Integer(digit), divisor)
        } else if operand != ""
            value := Float(operand)
        for range in StrSplit(match[4], ",", " ") {
            limits := StrSplit(range, "..",, 2)
            upper := limits.Length == 2 ? limits[2] : limits[1]
            if value >= Float(limits[1]) && value <= Float(upper) {
                equal := true
                break
            }
        }
    }
    return equal == (match[3] == "=")
}

ts_runtime_intlPluralRange(rules, locale, skeleton, first, last) {
    static select := DllCall("GetProcAddress", "Ptr", ts_runtime_loadIcu(), "AStr", "uplrules_selectForRange", "Ptr")
    if !select
        return "other"
    status := 0
    format := DllCall("icu\unumrf_openForSkeletonWithCollapseAndIdentityFallback", "WStr", skeleton, "Int", StrLen(skeleton),
        "Int", 1, "Int", 3, "AStr", locale, "Ptr", 0, "Int*", &status, "CDecl Ptr")
    result := 0
    try {
        ts_runtime_intlCheck(status, "open a plural range format")
        result := DllCall("icu\unumrf_openResult", "Int*", &status, "CDecl Ptr")
        ts_runtime_intlCheck(status, "allocate a plural range")
        DllCall("icu\unumrf_formatDoubleRange", "Ptr", format, "Double", first, "Double", last,
            "Ptr", result, "Int*", &status, "CDecl")
        output := Buffer(32)
        size := DllCall(select, "Ptr", rules, "Ptr", result, "Ptr", output, "Int", 16, "Int*", &status, "CDecl Int")
        ts_runtime_intlCheck(status, "select a plural range category")
        return StrGet(output, size, "UTF-16")
    } finally {
        if result
            DllCall("icu\unumrf_closeResult", "Ptr", result, "CDecl")
        if format
            DllCall("icu\unumrf_close", "Ptr", format, "CDecl")
    }
}

ts_runtime_intlPluralRulesSupportedLocales(locales := unset, options := unset, extra*) {
    return ts_runtime_intlSupported(locales ?? ts_runtime_undefined(), ts_runtime_intlAvailable("uloc"), options?)
}`

export const intlRelativeTimeRuntime = String.raw`class ts_runtime_IntlRelativeTimeFormat {
    __New(locales := unset, options := unset, extra*) {
        requested := ts_runtime_intlLocaleList(locales ?? ts_runtime_undefined())
        settings := ts_runtime_intlOptions(options?)
        ts_runtime_intlLocaleMatcher(settings)
        system := ts_runtime_intlUnicodeOption(settings, "numberingSystem")
        locale := ts_runtime_intlResolveNumberLocale(requested, "udat", system, &tag, &numbering)
        styles := Map("long", 0, "short", 1, "narrow", 2)
        this.Style := ts_runtime_intlChoice(settings, "style", "long", styles)
        this.Numeric := ts_runtime_intlChoice(settings, "numeric", "always", Map("always", true, "auto", true))
        this.Locale := tag
        this.NumberingSystem := numbering
        locale .= InStr(locale, "@") ? ";numbers=" . numbering : "@numbers=" . numbering
        status := 0
        this.Handle := DllCall("icu\ureldatefmt_open", "AStr", locale, "Ptr", 0, "Int", styles[this.Style],
            "Int", 0x100, "Int*", &status, "CDecl Ptr")
        ts_runtime_intlCheck(status, "open a relative time formatter")
    }

    __Delete() {
        if this.HasOwnProp("Handle") && this.Handle
            DllCall("icu\ureldatefmt_close", "Ptr", this.Handle, "CDecl")
    }

    ResolvedOptions(*) => ts_runtime_RecordMap("locale", this.Locale, "style", this.Style,
        "numeric", this.Numeric, "numberingSystem", this.NumberingSystem)

    Format(value := unset, unit := unset, extra*) => this.FormatValue(value?, unit?, false)

    FormatToParts(value := unset, unit := unset, extra*) => this.FormatValue(value?, unit?, true)

    FormatValue(value := unset, unit := unset, parts := false) {
        static units := Map("year", 0, "quarter", 1, "month", 2, "week", 3,
            "day", 4, "hour", 5, "minute", 6, "second", 7)
        amount := ts_runtime_toNumeric(value ?? ts_runtime_undefined())
        if Type(amount) != "Float"
            throw TypeError("Intl.RelativeTimeFormat expects a Number")
        name := ts_runtime_stringCoerce(unit ?? ts_runtime_undefined())
        if !ts_runtime_numberIsFinite(amount)
            throw ts_runtime_RangeError("Invalid relative time")
        if SubStr(name, -1) == "s"
            name := SubStr(name, 1, -1)
        if !units.Has(name)
            throw ts_runtime_RangeError("Invalid relative time unit")
        ; Older English ICU data lacks relative zero for sub-day units.
        if this.Numeric == "auto" && amount == 0 && this.Style == "long" && (name == "minute" || name == "hour") &&
            RegExMatch(this.Locale, "^en(-|$)") {
            text := "this " . name
            return parts ? [ts_runtime_RecordMap("type", "literal", "value", text)] : text
        }
        static formattedResult := DllCall("GetProcAddress", "Ptr", ts_runtime_loadIcu(), "AStr", "ureldatefmt_openResult", "Ptr")
        if !formattedResult {
            text := this.LegacyFormat(amount, units[name])
            ; The older relative date API uses legacy grouping defaults. Keep
            ; its localized affixes, but format the digits with NumberFormat.
            if RegExMatch(text, "\p{Nd}(?:[\p{Nd}\p{Zs}.,'’\x{066B}\x{066C}]*\p{Nd})?", &digits) {
                if !this.HasOwnProp("NumberFormat")
                    this.NumberFormat := ts_runtime_IntlNumberFormat(this.Locale, ts_runtime_RecordMap("numberingSystem", this.NumberingSystem))
                text := SubStr(text, 1, digits.Pos - 1) . this.NumberFormat.Format(Abs(amount)) . SubStr(text, digits.Pos + digits.Len)
            }
            return parts ? this.LegacyParts(text, amount, name) : text
        }
        entry := this.Numeric == "always" ? "icu\ureldatefmt_formatNumericToResult" : "icu\ureldatefmt_formatToResult"
        status := 0
        result := DllCall("icu\ureldatefmt_openResult", "Int*", &status, "CDecl Ptr")
        try {
            ts_runtime_intlCheck(status, "allocate a formatted relative time")
            DllCall(entry, "Ptr", this.Handle, "Double", amount, "Int", units[name],
                "Ptr", result, "Int*", &status, "CDecl")
            formatted := DllCall("icu\ureldatefmt_resultAsValue", "Ptr", result, "Int*", &status, "CDecl Ptr")
            text := ts_runtime_intlFormattedValueString(formatted, &status)
            if !parts
                return text
            fields := ts_runtime_intlFormattedNumberFields(formatted, StrLen(text))
            resultParts := ts_runtime_intlReadNumberParts(fields, text, Abs(amount), "decimal")
            for part in resultParts {
                if part["type"] != "literal"
                    part.SetData("unit", name)
            }
            return resultParts
        } finally {
            if result
                DllCall("icu\ureldatefmt_closeResult", "Ptr", result, "CDecl")
        }
    }

    LegacyFormat(amount, unit) {
        entry := this.Numeric == "always" ? "icu\ureldatefmt_formatNumeric" : "icu\ureldatefmt_format"
        capacity := 128
        Loop {
            status := 0
            output := Buffer(capacity * 2)
            length := DllCall(entry, "Ptr", this.Handle, "Double", amount, "Int", unit,
                "Ptr", output, "Int", capacity, "Int*", &status, "CDecl Int")
            if status != 15 {
                ts_runtime_intlCheck(status, "format relative time")
                return length ? StrGet(output, length, "UTF-16") : ""
            }
            capacity := length + 1
        }
    }

    LegacyParts(text, amount, unit) {
        if !this.HasOwnProp("NumberFormat")
            this.NumberFormat := ts_runtime_IntlNumberFormat(this.Locale, ts_runtime_RecordMap("numberingSystem", this.NumberingSystem))
        numeric := this.NumberFormat.FormatToParts(Abs(amount))
        formatted := ""
        for part in numeric
            formatted .= part["value"]
        start := InStr(text, formatted, true)
        if !start
            return [ts_runtime_RecordMap("type", "literal", "value", text)]
        parts := []
        if start > 1
            parts.Push(ts_runtime_RecordMap("type", "literal", "value", SubStr(text, 1, start - 1)))
        for part in numeric {
            part.SetData("unit", unit)
            parts.Push(part)
        }
        finish := start + StrLen(formatted)
        if finish <= StrLen(text)
            parts.Push(ts_runtime_RecordMap("type", "literal", "value", SubStr(text, finish)))
        return parts
    }
}

ts_runtime_intlRelativeTimeFormatSupportedLocales(locales := unset, options := unset, extra*) {
    return ts_runtime_intlSupported(locales ?? ts_runtime_undefined(), ts_runtime_intlAvailable("udat"), options?)
}`
