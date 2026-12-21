export const intlAliasRuntime = String.raw`ts_runtime_intlAlias(category, key) {
    static aliases := Map()
    id := category . "/" . key
    if aliases.Has(id)
        return aliases[id]
    status := 0
    bundle := DllCall("icu\ures_openDirect", "Ptr", 0, "AStr", "metadata", "Int*", &status, "CDecl Ptr")
    try {
        for field in ["alias", category, key] {
            if !bundle || status > 0
                return aliases[id] := ""
            child := DllCall("icu\ures_getByKey", "Ptr", bundle, "AStr", field, "Ptr", 0, "Int*", &status, "CDecl Ptr")
            DllCall("icu\ures_close", "Ptr", bundle, "CDecl")
            bundle := child
        }
        if !bundle || status > 0
            return aliases[id] := ""
        address := DllCall("icu\ures_getStringByKey", "Ptr", bundle, "AStr", "replacement", "Int*", &size := 0,
            "Int*", &status, "CDecl Ptr")
        return aliases[id] := address && status <= 0 ? StrGet(address, size, "UTF-16") : ""
    } finally {
        if bundle
            DllCall("icu\ures_close", "Ptr", bundle, "CDecl")
    }
}

ts_runtime_intlCanonicalBase(base) {
    static languageId := "^([a-z]{2,3}|[a-z]{5,8})(?:-([a-z]{4}))?(?:-([a-z]{2}|[0-9]{3}))?((?:-(?:[0-9][a-z0-9]{3}|[a-z0-9]{5,8}))*)$"
    if !RegExMatch(base, languageId, &parts)
        throw ts_runtime_RangeError("Invalid language identifier")
    ; ICU preserves this grandfathered input as a private-use suffix.
    if base == "cel-gaulish"
        return "xtg"
    language := parts[1]
    script := parts[2]
    region := StrUpper(parts[3])
    variants := parts[4]
    if variants != "" && (replacement := ts_runtime_intlAlias("language", StrReplace(base, "-", "_")))
        return StrReplace(replacement, "_", "-")
    replacement := ts_runtime_intlAlias("language", language)
    if replacement != "" && RegExMatch(StrLower(StrReplace(replacement, "_", "-")), languageId, &alias) {
        language := alias[1]
        if script == ""
            script := alias[2]
        if region == ""
            region := StrUpper(alias[3])
    }
    prefix := language . (script == "" ? "" : "-" . script)
    if region != "" && (replacement := ts_runtime_intlAlias("territory", region)) {
        region := StrSplit(replacement, " ")[1]
        if InStr(replacement, " ") {
            likely := ts_runtime_intlLocalePart(StrReplace(prefix, "-", "_"), "addLikelySubtags")
            country := ts_runtime_intlLocalePart(likely, "getCountry")
            if Type(country) == "String" && InStr(" " . replacement . " ", " " . country . " ")
                region := country
        }
    }
    return prefix . (region == "" ? "" : "-" . region) . variants
}

ts_runtime_intlCanonicalInput(tag) {
    tag := StrLower(tag)
    RegExMatch(tag, "^(.+?)(?=-[a-z0-9]-|$)", &base)
    result := ts_runtime_intlCanonicalBase(base[1])
    rest := SubStr(tag, base.Len + 1)
    seen := Map()
    while rest != "" {
        if SubStr(rest, 1, 3) == "-x-"
            return result . rest
        if !RegExMatch(rest, "^-([a-z0-9])((?:-[a-z0-9]{2,8})+)(?=-|$)", &extension) || seen.Has(extension[1])
            throw ts_runtime_RangeError("Invalid locale extension")
        key := extension[1]
        seen[key] := true
        value := extension[2]
        if key == "u" {
            if RegExMatch(value, "-[a-z0-9][0-9](?=-|$)")
                throw ts_runtime_RangeError("Invalid Unicode extension key")
            if RegExMatch(value, "-(sd|rg)-([a-z0-9]{3,8})(?=-|$)", &subdivision) {
                replacement := ts_runtime_intlAlias("subdivision", subdivision[2])
                if replacement != ""
                    value := StrReplace(value, subdivision[0], "-" . subdivision[1] . "-" . StrSplit(replacement, " ")[1])
            }
        } else if key == "t" {
            fields := RegExMatch(value, "-[a-z][0-9](?=-|$)")
            language := fields ? SubStr(value, 1, fields - 1) : value
            tail := fields ? SubStr(value, fields) : ""
            if !RegExMatch(tail, "^(?:-[a-z][0-9](?:-[a-z0-9]{3,8})+)*$")
                throw ts_runtime_RangeError("Invalid transformed extension")
            if language != ""
                language := "-" . StrLower(ts_runtime_intlLanguageTag(ts_runtime_intlLocaleId(SubStr(language, 2))))
            ordered := ""
            while tail != "" {
                RegExMatch(tail, "^-[a-z][0-9](?:-[a-z0-9]{3,8})+", &field)
                ordered .= (ordered == "" ? "" : "|") . field[0]
                tail := SubStr(tail, field.Len + 1)
            }
            value := language . StrReplace(Sort(ordered, "D|"), "|")
        }
        result .= "-" . key . value
        rest := SubStr(rest, extension.Len + 1)
    }
    return result
}`
