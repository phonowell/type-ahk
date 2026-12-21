export const intlUnitsRuntime = String.raw`ts_runtime_intlUnits() {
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
    return units
}`

export const intlSupportedValuesRuntime = String.raw`ts_runtime_intlCollations(id) {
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

ts_runtime_displayCurrency(locale, code, output, capacity, &status) {
    address := DllCall("icu\ucurr_getName", "WStr", code, "AStr", locale, "Int", 1,
        "Char*", &choiceFormat := 0, "Int*", &length := 0, "Int*", &status, "CDecl Ptr")
    if !address || StrGet(address, length, "UTF-16") == code
        return 0
    if capacity > length
        StrPut(StrGet(address, length, "UTF-16"), output, "UTF-16")
    return length
}

ts_runtime_intlCurrencies() {
    ; The ICU ISO enumeration omits some historic and non-tender codes.
    ; Query the same names as DisplayNames once over the three-letter domain.
    static names := Map()
    if !names.Count {
        Loop 17576 {
            n := A_Index - 1
            code := Chr(65 + n // 676) . Chr(65 + Mod(n // 26, 26)) . Chr(65 + Mod(n, 26))
            if ts_runtime_displayCurrency("en", code, 0, 0, &status := 0)
                names[code] := true
        }
    }
    return names
}

ts_runtime_intlSupportedValues(value := unset, extra*) {
    ts_runtime_loadIcu()
    key := ts_runtime_stringCoerce(value ?? ts_runtime_undefined())
    if ts_runtime_stringHasNul(&key)
        throw ts_runtime_RangeError("Invalid Intl supported value key")
    values := Map()
    if key == "unit" {
        values := ts_runtime_intlUnits()
    } else if key == "currency" {
        values := ts_runtime_intlCurrencies()
    } else {
        status := 0
        switch key {
        case "calendar":
            list := DllCall("icu\ucal_getKeywordValuesForLocale", "AStr", "calendar", "AStr", "root",
                "Char", 0, "Int*", &status, "CDecl Ptr")
        case "collation":
            list := DllCall("icu\ucol_getKeywordValues", "AStr", "collation", "Int*", &status, "CDecl Ptr")
        case "numberingSystem":
            list := DllCall("icu\unumsys_openAvailableNames", "Int*", &status, "CDecl Ptr")
        case "timeZone":
            list := DllCall("icu\ucal_openTimeZoneIDEnumeration", "Int", 1, "Ptr", 0, "Ptr", 0,
                "Int*", &status, "CDecl Ptr")
        default:
            throw ts_runtime_RangeError("Invalid Intl supportedValuesOf key")
        }
        try {
            ts_runtime_intlCheck(status, "open an Intl value enumeration")
            while address := DllCall("icu\uenum_next", "Ptr", list, "Ptr", 0, "Int*", &status, "CDecl Ptr") {
                item := ts_runtime_intlCanonicalValue(key, StrGet(address, "UTF-8"))
                if item != ""
                    values[item] := true
            }
            ts_runtime_intlCheck(status, "read an Intl value enumeration")
        } finally {
            if list
                DllCall("icu\uenum_close", "Ptr", list, "CDecl")
        }
    }
    if key == "numberingSystem"
        for system in ts_runtime_intlDigitSets()
            values[system] := true
    if key == "collation"
        for id in ts_runtime_intlAvailable("ucol")
            for collation in ts_runtime_intlCollations(id)
                values[collation] := true
    keys := ""
    for item in values
        keys .= item . Chr(10)
    return keys == "" ? [] : StrSplit(Sort(RTrim(keys, Chr(10)), "C"), Chr(10))
}

ts_runtime_intlTimeZoneName(id) {
    ; Exclude ICU-only compatibility identifiers and the unknown-zone sentinel.
    return !RegExMatch(id, "^(?:SystemV/|US/Pacific-New$|Etc/Unknown$|[A-Z]{3}$)")
        || RegExMatch(id, "^(?:UTC|GMT|UCT|CET|EET|MET|WET|EST|MST|HST|PRC|ROC|ROK)$")
}

ts_runtime_intlCanonicalValue(key, value) {
    if key == "timeZone" && !ts_runtime_intlTimeZoneName(value)
        return ""
    if key == "timeZone" && (value == "Etc/UTC" || value == "Etc/GMT")
        return "UTC"
    if key == "calendar" || key == "collation" {
        if key == "collation" && (value == "standard" || value == "search")
            return ""
        address := DllCall("icu\uloc_toUnicodeLocaleType", "AStr", key, "AStr", value, "CDecl Ptr")
        return address ? StrGet(address, "UTF-8") : ""
    }
    if key == "numberingSystem" {
        status := 0
        system := DllCall("icu\unumsys_openByName", "AStr", value, "Int*", &status, "CDecl Ptr")
        try {
            ts_runtime_intlCheck(status, "inspect a numbering system")
            return DllCall("icu\unumsys_isAlgorithmic", "Ptr", system, "CDecl Char") ? "" : value
        } finally {
            if system
                DllCall("icu\unumsys_close", "Ptr", system, "CDecl")
        }
    }
    return value
}`
