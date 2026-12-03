export const intlCollatorRuntime = String.raw`class ts_runtime_IntlCollator {
    __New(locales := unset, options := unset, extra*) {
        settings := options ?? ts_runtime_undefined()
        this.LocaleId := ts_runtime_intlResolve(locales ?? ts_runtime_undefined(), ts_runtime_intlAvailable("ucol"))
        this.Usage := ts_runtime_intlChoice(settings, "usage", "sort", Map("sort", true, "search", true))
        this.Sensitivity := ts_runtime_intlChoice(settings, "sensitivity", "variant",
            Map("base", true, "accent", true, "case", true, "variant", true))
        this.Numeric := ts_runtime_truthy(ts_runtime_intlOption(settings, "numeric", false))
        this.IgnorePunctuation := ts_runtime_truthy(ts_runtime_intlOption(settings, "ignorePunctuation", false))
        first := Map("false", 16, "lower", 24, "upper", 25)
        this.CaseFirst := ts_runtime_intlChoice(settings, "caseFirst", "false", first)
        id := this.LocaleId
        if this.Usage == "search"
            id .= "@collation=search"
        status := 0
        this.Handle := DllCall("icu\ucol_open", "AStr", id, "Int*", &status, "CDecl Ptr")
        ts_runtime_intlCheck(status, "open a collator")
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

    ResolvedOptions(*) => ts_runtime_RecordMap("locale", ts_runtime_intlLanguageTag(this.LocaleId),
        "usage", this.Usage, "sensitivity", this.Sensitivity, "ignorePunctuation", this.IgnorePunctuation,
        "collation", "default", "numeric", this.Numeric, "caseFirst", this.CaseFirst)
}

ts_runtime_intlCollatorSupportedLocales(locales := unset, extra*) {
    return ts_runtime_intlSupported(locales ?? ts_runtime_undefined(), ts_runtime_intlAvailable("ucol"))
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
        this.LocaleId := ts_runtime_intlResolve(locales ?? ts_runtime_undefined(), ts_runtime_intlAvailable("uloc"))
        types := Map("cardinal", 0, "ordinal", 1)
        this.Type := ts_runtime_intlChoice(options ?? ts_runtime_undefined(), "type", "cardinal", types)
        status := 0
        this.Handle := DllCall("icu\uplrules_openForType", "AStr", this.LocaleId, "Int", types[this.Type],
            "Int*", &status, "CDecl Ptr")
        ts_runtime_intlCheck(status, "open plural rules")
    }

    __Delete() {
        if this.HasOwnProp("Handle") && this.Handle
            DllCall("icu\uplrules_close", "Ptr", this.Handle, "CDecl")
    }

    Select(value := unset, extra*) {
        number := ts_runtime_toNumeric(value ?? ts_runtime_undefined())
        if Type(number) != "Float"
            throw TypeError("Intl.PluralRules expects a Number")
        if !ts_runtime_numberIsFinite(number)
            return "other"
        output := Buffer(32)
        status := 0
        size := DllCall("icu\uplrules_select", "Ptr", this.Handle, "Double", Round(Abs(number), 3),
            "Ptr", output, "Int", 16, "Int*", &status, "CDecl Int")
        ts_runtime_intlCheck(status, "select a plural category")
        return StrGet(output, size, "UTF-16")
    }
}

ts_runtime_intlPluralRulesSupportedLocales(locales := unset, extra*) {
    return ts_runtime_intlSupported(locales ?? ts_runtime_undefined(), ts_runtime_intlAvailable("uloc"))
}`

export const intlRelativeTimeRuntime = String.raw`class ts_runtime_IntlRelativeTimeFormat {
    __New(locales := unset, options := unset, extra*) {
        this.LocaleId := ts_runtime_intlResolve(locales ?? ts_runtime_undefined(), ts_runtime_intlAvailable("udat"))
        settings := options ?? ts_runtime_undefined()
        styles := Map("long", 0, "short", 1, "narrow", 2)
        this.Style := ts_runtime_intlChoice(settings, "style", "long", styles)
        this.Numeric := ts_runtime_intlChoice(settings, "numeric", "always", Map("always", true, "auto", true))
        status := 0
        this.Handle := DllCall("icu\ureldatefmt_open", "AStr", this.LocaleId, "Ptr", 0, "Int", styles[this.Style],
            "Int", 0x100, "Int*", &status, "CDecl Ptr")
        ts_runtime_intlCheck(status, "open a relative time formatter")
    }

    __Delete() {
        if this.HasOwnProp("Handle") && this.Handle
            DllCall("icu\ureldatefmt_close", "Ptr", this.Handle, "CDecl")
    }

    Format(value, unit, extra*) {
        static units := Map("year", 0, "quarter", 1, "month", 2, "week", 3,
            "day", 4, "hour", 5, "minute", 6, "second", 7)
        amount := ts_runtime_toNumeric(value)
        if Type(amount) != "Float"
            throw TypeError("Intl.RelativeTimeFormat expects a Number")
        if !ts_runtime_numberIsFinite(amount)
            throw ts_runtime_RangeError("Invalid relative time")
        name := ts_runtime_stringCoerce(unit)
        if SubStr(name, -1) == "s"
            name := SubStr(name, 1, -1)
        if !units.Has(name)
            throw ts_runtime_RangeError("Invalid relative time unit")
        entry := this.Numeric == "always" ? "icu\ureldatefmt_formatNumeric" : "icu\ureldatefmt_format"
        status := 0
        capacity := 128
        Loop {
            output := Buffer(capacity * 2)
            size := DllCall(entry, "Ptr", this.Handle, "Double", amount, "Int", units[name],
                "Ptr", output, "Int", capacity, "Int*", &status, "CDecl Int")
            if status != 15 {
                ts_runtime_intlCheck(status, "format relative time")
                return StrGet(output, size, "UTF-16")
            }
            capacity := size + 1
            status := 0
        }
    }
}

ts_runtime_intlRelativeTimeFormatSupportedLocales(locales := unset, extra*) {
    return ts_runtime_intlSupported(locales ?? ts_runtime_undefined(), ts_runtime_intlAvailable("udat"))
}`
