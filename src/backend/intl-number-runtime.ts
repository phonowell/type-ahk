export const intlNumberFormatRuntime = String.raw`class ts_runtime_IntlNumberFormat {
    __New(locales := unset, options := unset, extra*) {
        requested := locales ?? ts_runtime_undefined()
        locale := ts_runtime_intlResolve(requested, ts_runtime_intlAvailable("unum"))
        settings := options ?? ts_runtime_undefined()
        status := 0
        fields := ts_runtime_RecordMap("locale", ts_runtime_intlLanguageTag(locale))
        skeleton := ts_runtime_intlNumberSkeleton(locale, settings, fields)
        this.Options := fields
        this.Handle := DllCall("icu\unumf_openForSkeletonAndLocale", "WStr", skeleton, "Int", StrLen(skeleton),
            "AStr", locale, "Int*", &status, "CDecl Ptr")
        ts_runtime_intlCheck(status, "open a number formatter")
    }

    __Delete() {
        if this.HasOwnProp("Handle") && this.Handle
            DllCall("icu\unumf_close", "Ptr", this.Handle, "CDecl")
    }

    ResolvedOptions(*) => this.Options.Clone()

    Format(value := unset, extra*) {
        number := ts_runtime_toNumeric(value ?? ts_runtime_undefined())
        status := 0
        result := DllCall("icu\unumf_openResult", "Int*", &status, "CDecl Ptr")
        try {
            ts_runtime_intlCheck(status, "allocate a formatted number")
            if number is ts_runtime_BigInt {
                digits := number.Digits
                DllCall("icu\unumf_formatDecimal", "Ptr", this.Handle, "AStr", digits, "Int", StrLen(digits),
                    "Ptr", result, "Int*", &status, "CDecl")
            } else
                DllCall("icu\unumf_formatDouble", "Ptr", this.Handle, "Double", number,
                    "Ptr", result, "Int*", &status, "CDecl")
            ts_runtime_intlCheck(status, "format a number")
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
        } finally {
            if result
                DllCall("icu\unumf_closeResult", "Ptr", result, "CDecl")
        }
    }
}

ts_runtime_intlNumberFormatSupportedLocales(locales := unset, extra*) {
    return ts_runtime_intlSupported(locales ?? ts_runtime_undefined(), ts_runtime_intlAvailable("unum"))
}

ts_runtime_intlNumericString(value, locales := unset, options := unset, extra*) {
    return ts_runtime_IntlNumberFormat(locales?, options?).Format(value)
}

ts_runtime_intlNumberSkeleton(locale, options, fields) {
    static styles := Map("decimal", "", "percent", " percent scale/100", "currency", "", "unit", "")
    static notations := Map("standard", "", "scientific", " scientific", "engineering", " engineering", "compact", "")
    static signs := Map("auto", "", "never", "-never", "always", "-always", "exceptZero", "-except-zero")
    static grouping := Map("auto", "", "min2", " group-min2", "always", " group-on-aligned")
    style := ts_runtime_intlChoice(options, "style", "decimal", styles)
    notation := ts_runtime_intlChoice(options, "notation", "standard", notations)
    sign := ts_runtime_intlChoice(options, "signDisplay", "auto", signs)
    fields.SetData("style", style)
    fields.SetData("notation", notation)
    fields.SetData("signDisplay", sign)
    system := ts_runtime_intlNumberingSystem(locale, options)
    fields.SetData("numberingSystem", system)
    skeleton := "rounding-mode-half-up numbering-system/" . system . styles[style] . notations[notation]
    if notation == "compact" {
        compact := ts_runtime_intlChoice(options, "compactDisplay", "short", Map("short", true, "long", true))
        fields.SetData("compactDisplay", compact)
        skeleton .= " compact-" . compact
    }
    skeleton .= ts_runtime_intlNumberUnit(style, options, fields, &minimum, &maximum, &accounting)
    if accounting && sign != "never"
        skeleton .= " sign-accounting" . signs[sign]
    else if sign != "auto"
        skeleton .= " sign" . signs[sign]
    group := ts_runtime_intlOption(options, "useGrouping", notation == "compact" ? "min2" : "auto")
    if Type(group) == "Integer"
        group := group ? "always" : false
    else if group == "true" || group == "false"
        group := notation == "compact" ? "min2" : "auto"
    if group != false && !grouping.Has(group)
        throw ts_runtime_RangeError("Invalid Intl useGrouping")
    fields.SetData("useGrouping", group)
    skeleton .= group == false ? " group-off" : grouping[group]
    integer := ts_runtime_intlNumberDigits(options, "minimumIntegerDigits", 1, 1, 21)
    fields.SetData("minimumIntegerDigits", Float(integer))
    if integer > 1
        skeleton .= " integer-width/+" . ts_runtime_zeroes(integer)
    return skeleton . ts_runtime_intlNumberPrecision(options, fields, minimum, maximum, notation)
}

ts_runtime_intlNumberUnit(style, options, fields, &minimum, &maximum, &accounting) {
    minimum := 0
    maximum := style == "percent" ? 0 : 3
    accounting := false
    if style == "currency" {
        currency := ts_runtime_intlOption(options, "currency", ts_runtime_undefined())
        if currency == ts_runtime_undefined()
            throw TypeError("Intl.NumberFormat requires a currency code")
        currency := StrUpper(ts_runtime_stringCoerce(currency))
        if !RegExMatch(currency, "\A[A-Z]{3}\z")
            throw ts_runtime_RangeError("Invalid currency code")
        sign := ts_runtime_intlChoice(options, "currencySign", "standard", Map("standard", false, "accounting", true))
        widths := Map("symbol", "", "narrowSymbol", " unit-width-narrow", "code", " unit-width-iso-code", "name", " unit-width-full-name")
        display := ts_runtime_intlChoice(options, "currencyDisplay", "symbol", widths)
        fields.SetData("currency", currency)
        fields.SetData("currencySign", sign)
        fields.SetData("currencyDisplay", display)
        accounting := sign == "accounting"
        status := 0
        minimum := DllCall("icu\ucurr_getDefaultFractionDigits", "WStr", currency, "Int*", &status, "CDecl Int")
        ts_runtime_intlCheck(status, "read currency digits")
        maximum := minimum
        return " currency/" . currency . widths[display]
    }
    if style == "unit" {
        unit := ts_runtime_intlOption(options, "unit", ts_runtime_undefined())
        if unit == ts_runtime_undefined()
            throw TypeError("Intl.NumberFormat requires a unit")
        unit := ts_runtime_stringCoerce(unit)
        widths := Map("short", "", "narrow", " unit-width-narrow", "long", " unit-width-full-name")
        display := ts_runtime_intlChoice(options, "unitDisplay", "short", widths)
        fields.SetData("unit", unit)
        fields.SetData("unitDisplay", display)
        names := StrSplit(unit, "-per-")
        if names.Length > 2
            throw ts_runtime_RangeError("Invalid measurement unit")
        token := " measure-unit/" . ts_runtime_intlMeasureUnit(names[1])
        if names.Length == 2
            token .= " per-measure-unit/" . ts_runtime_intlMeasureUnit(names[2])
        return token . widths[display]
    }
    return ""
}

ts_runtime_intlMeasureUnit(name) {
    static units := Map("acre", "area", "hectare", "area",
        "bit", "digital", "byte", "digital", "gigabit", "digital", "gigabyte", "digital",
        "kilobit", "digital", "kilobyte", "digital", "megabit", "digital", "megabyte", "digital",
        "petabyte", "digital", "terabit", "digital", "terabyte", "digital",
        "day", "duration", "hour", "duration", "microsecond", "duration", "millisecond", "duration",
        "minute", "duration", "month", "duration", "nanosecond", "duration", "second", "duration",
        "week", "duration", "year", "duration", "centimeter", "length", "foot", "length",
        "inch", "length", "kilometer", "length", "meter", "length", "mile", "length",
        "mile-scandinavian", "length", "millimeter", "length", "yard", "length",
        "gram", "mass", "kilogram", "mass", "ounce", "mass", "pound", "mass", "stone", "mass",
        "percent", "concentr", "degree", "angle", "celsius", "temperature", "fahrenheit", "temperature",
        "fluid-ounce", "volume", "gallon", "volume", "liter", "volume", "milliliter", "volume")
    if !units.Has(name)
        throw ts_runtime_RangeError("Invalid measurement unit")
    return units[name] . "-" . name
}

ts_runtime_intlNumberPrecision(options, fields, defaultMin, defaultMax, notation) {
    undefined := ts_runtime_undefined()
    minSignificant := ts_runtime_intlOption(options, "minimumSignificantDigits", undefined)
    maxSignificant := ts_runtime_intlOption(options, "maximumSignificantDigits", undefined)
    if minSignificant != undefined || maxSignificant != undefined {
        minimum := ts_runtime_intlNumberDigits(options, "minimumSignificantDigits", 1, 1, 21)
        maximum := ts_runtime_intlNumberDigits(options, "maximumSignificantDigits", 21, minimum, 21)
        fields.SetData("minimumSignificantDigits", Float(minimum))
        fields.SetData("maximumSignificantDigits", Float(maximum))
        return " " . StrReplace(ts_runtime_zeroes(minimum), "0", "@")
            . StrReplace(ts_runtime_zeroes(maximum - minimum), "0", "#")
    }
    minFraction := ts_runtime_intlOption(options, "minimumFractionDigits", undefined)
    maxFraction := ts_runtime_intlOption(options, "maximumFractionDigits", undefined)
    if notation == "compact" && minFraction == undefined && maxFraction == undefined {
        fields.SetData("minimumFractionDigits", Float(0))
        fields.SetData("maximumFractionDigits", Float(0))
        fields.SetData("minimumSignificantDigits", Float(1))
        fields.SetData("maximumSignificantDigits", Float(2))
        return ""
    }
    minimum := ts_runtime_intlNumberDigits(options, "minimumFractionDigits", defaultMin, 0, 100)
    maximum := ts_runtime_intlNumberDigits(options, "maximumFractionDigits", Max(minimum, defaultMax), 0, 100)
    if minFraction == undefined
        minimum := Min(minimum, maximum)
    if minimum > maximum
        throw ts_runtime_RangeError("Invalid Intl fraction digit range")
    fields.SetData("minimumFractionDigits", Float(minimum))
    fields.SetData("maximumFractionDigits", Float(maximum))
    return maximum ? " ." . ts_runtime_zeroes(minimum) . StrReplace(ts_runtime_zeroes(maximum - minimum), "0", "#")
        : " precision-integer"
}

ts_runtime_intlNumberDigits(options, name, fallback, lower, upper) {
    value := ts_runtime_toNumeric(ts_runtime_intlOption(options, name, fallback))
    if Type(value) != "Float" || !ts_runtime_numberIsFinite(value) || value < lower || value > upper
        throw ts_runtime_RangeError("Invalid Intl " . name)
    return Floor(value)
}

ts_runtime_intlNumberingSystem(locale, options) {
    requested := ts_runtime_intlOption(options, "numberingSystem", ts_runtime_undefined())
    if requested != ts_runtime_undefined() {
        requested := StrLower(ts_runtime_stringCoerce(requested))
        if !RegExMatch(requested, "\A[a-z0-9]{3,8}(?:-[a-z0-9]{3,8})*\z")
            throw ts_runtime_RangeError("Invalid numbering system")
        status := 0
        handle := DllCall("icu\unumsys_openByName", "AStr", requested, "Int*", &status, "CDecl Ptr")
        if handle {
            try {
                if !DllCall("icu\unumsys_isAlgorithmic", "Ptr", handle, "CDecl Char")
                    return requested
            } finally DllCall("icu\unumsys_close", "Ptr", handle, "CDecl")
        }
    }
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
