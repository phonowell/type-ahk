export const intlDisplayNamesRuntime = String.raw`class ts_runtime_IntlDisplayNames {
    __New(locales := unset, options := unset, *) {
        requested := ts_runtime_intlLocaleList(locales ?? ts_runtime_undefined())
        options := options ?? ts_runtime_undefined()
        if options != ts_runtime_undefined() && !ts_runtime_isObjectValue(options)
            throw TypeError("Intl.DisplayNames requires object options")
        ts_runtime_intlChoice(options, "localeMatcher", "best fit", Map("lookup", true, "best fit", true))
        locale := ts_runtime_intlResolveList(requested, ts_runtime_intlAvailable("uloc"))
        style := ts_runtime_intlChoice(options, "style", "long", Map("long", true, "short", true, "narrow", true))
        category := ts_runtime_intlOption(options, "type", ts_runtime_undefined())
        if category == ts_runtime_undefined()
            throw TypeError("Intl.DisplayNames requires a type")
        category := ts_runtime_stringCoerce(category)
        static types := Map("language", true, "region", true, "script", true, "currency", true, "calendar", true, "dateTimeField", true)
        if !types.Has(category)
            throw ts_runtime_RangeError("Invalid Intl.DisplayNames type")
        fallback := ts_runtime_intlChoice(options, "fallback", "code", Map("code", true, "none", true))
        dialect := ts_runtime_intlChoice(options, "languageDisplay", "dialect", Map("dialect", true, "standard", true))
        this.Locale := locale
        this.Options := ts_runtime_RecordMap("locale", ts_runtime_intlLanguageTag(locale), "style", style,
            "type", category, "fallback", fallback)
        if category == "language"
            this.Options.SetData("languageDisplay", dialect)
        status := 0
        if category == "dateTimeField" {
            this.DateFields := DllCall("icu\udatpg_open", "AStr", locale, "Int*", &status, "CDecl Ptr")
        } else if category != "currency" {
            contexts := Buffer(12)
            ; UDISPCTX_DIALECT_NAMES, UDISPCTX_LENGTH_SHORT, UDISPCTX_NO_SUBSTITUTE.
            NumPut("Int", dialect == "dialect" ? 1 : 0, "Int", style == "long" ? 512 : 513, "Int", 769, contexts)
            this.Names := DllCall("icu\uldn_openForContext", "AStr", locale, "Ptr", contexts, "Int", 3,
                "Int*", &status, "CDecl Ptr")
        }
        ts_runtime_intlCheck(status, "open a display-name formatter")
    }

    __Delete() {
        if ObjHasOwnProp(this, "Names") && this.Names
            DllCall("icu\uldn_close", "Ptr", this.Names, "CDecl")
        if ObjHasOwnProp(this, "DateFields") && this.DateFields
            DllCall("icu\udatpg_close", "Ptr", this.DateFields, "CDecl")
    }

    ResolvedOptions(*) => this.Options.Clone()

    Of(value := unset, *) {
        category := this.Options["type"]
        code := ts_runtime_displayNameCode(category, ts_runtime_stringCoerce(value ?? ts_runtime_undefined()))
        operation := this.GetOperation(category, code)
        if operation {
            status := 0
            capacity := operation.Call(0, 0, &status)
            if (status <= 0 || status == 15) && capacity > 0 {
                output := Buffer((capacity + 1) * 2)
                status := 0
                size := operation.Call(output, capacity + 1, &status)
                ts_runtime_intlCheck(status, "read a display name")
                if size
                    return StrGet(output, size, "UTF-16")
            }
        }
        return this.Options["fallback"] == "code" ? code : ts_runtime_undefined()
    }

    GetOperation(category, code) {
        if category == "currency"
            return ts_runtime_displayCurrency.Bind(this.Locale, code)
        if category == "dateTimeField" {
            style := this.Options["style"]
            width := style == "long" ? 0 : style == "short" ? 1 : 2
            return ts_runtime_displayDateField.Bind(this.DateFields, ts_runtime_displayDateFields()[code], width)
        }
        if category == "calendar" {
            legacy := DllCall("icu\uloc_toLegacyType", "AStr", "ca", "AStr", code, "CDecl Ptr")
            if !legacy
                return false
            return ts_runtime_displayName.Bind("uldn_keyValueDisplayName", this.Names, "calendar", StrGet(legacy, "UTF-8"))
        }
        static methods := Map("language", "uldn_localeDisplayName", "region", "uldn_regionDisplayName", "script", "uldn_scriptDisplayName")
        return ts_runtime_displayName.Bind(methods[category], this.Names, "", category == "language" ? ts_runtime_intlLocaleId(code) : code)
    }
}

ts_runtime_displayName(method, names, key, code, output, capacity, &status) {
    if key != ""
        size := DllCall("icu\" . method, "Ptr", names, "AStr", key, "AStr", code, "Ptr", output,
            "Int", capacity, "Int*", &status, "CDecl Int")
    else
        size := DllCall("icu\" . method, "Ptr", names, "AStr", code, "Ptr", output, "Int", capacity,
            "Int*", &status, "CDecl Int")
    ; Some Windows ICU calls copy the lookup key when localized data is missing.
    if output && status <= 0 && size == StrLen(code) && StrGet(output, size, "UTF-16") == code
        return 0
    return size
}

ts_runtime_displayDateField(fields, field, width, output, capacity, &status) {
    return DllCall("icu\udatpg_getFieldDisplayName", "Ptr", fields, "Int", field, "Int", width, "Ptr", output,
        "Int", capacity, "Int*", &status, "CDecl Int")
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

ts_runtime_displayDateFields() {
    static fields := Map("era", 0, "year", 1, "quarter", 2, "month", 3, "weekOfYear", 4, "weekday", 6,
        "day", 9, "dayPeriod", 10, "hour", 11, "minute", 12, "second", 13, "timeZoneName", 15)
    return fields
}

ts_runtime_displayNameCode(category, code) {
    switch category {
    case "language":
        if RegExMatch(code, "\A(?:[a-zA-Z]{2,3}|[a-zA-Z]{5,8})(?:-[a-zA-Z]{4})?(?:-(?:[a-zA-Z]{2}|[0-9]{3}))?(?:-(?:[a-zA-Z0-9]{5,8}|[0-9][a-zA-Z0-9]{3}))*\z")
            return ts_runtime_intlLanguageTag(ts_runtime_intlLocaleId(code))
    case "region":
        if RegExMatch(code, "\A(?:[A-Za-z]{2}|[0-9]{3})\z")
            return StrUpper(code)
    case "script":
        if RegExMatch(code, "\A[A-Za-z]{4}\z")
            return StrUpper(SubStr(code, 1, 1)) . StrLower(SubStr(code, 2))
    case "currency":
        if RegExMatch(code, "\A[A-Za-z]{3}\z")
            return StrUpper(code)
    case "calendar":
        if RegExMatch(code, "\A[A-Za-z0-9]{3,8}(?:-[A-Za-z0-9]{3,8})*\z")
            return StrLower(code)
    case "dateTimeField":
        if ts_runtime_displayDateFields().Has(code)
            return code
    }
    throw ts_runtime_RangeError("Invalid display name code")
}

ts_runtime_intlDisplayNamesSupportedLocales(locales := unset, options := unset, *) {
    return ts_runtime_intlSupported(locales ?? ts_runtime_undefined(), ts_runtime_intlAvailable("uloc"), options?)
}`
