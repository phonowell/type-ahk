import { languageGroups, numberingDigits } from './locale-data.js'
import { intlAliasRuntime } from './intl-alias-runtime.js'

export const intlLocaleRuntime = String.raw`class ts_runtime_IntlLocale {
    __New(tag := unset, options := unset, extra*) {
        tag := ts_runtime_intlUnwrap(tag ?? ts_runtime_undefined())
        if tag is ts_runtime_IntlLocale
            tag := tag.Tag
        else if ts_runtime_isObjectValue(tag)
            tag := ts_runtime_stringCoerce(tag)
        if Type(tag) != "String"
            throw TypeError("Intl.Locale requires a language tag")
        settings := ts_runtime_intlOptions(options?)
        this.Id := ts_runtime_intlLocaleId(tag)
        if settings != ts_runtime_undefined()
            this.Id := ts_runtime_intlApplyLocaleOptions(ts_runtime_intlLanguageTag(this.Id, tag), settings)
        this.Tag := ts_runtime_intlLanguageTag(this.Id, tag)
        this.Keywords := ts_runtime_intlKeywords(this.Tag)
    }

    ToString(*) => this.Tag
    ts_runtime_toStringMember(*) => this.Tag
    Maximize(*) => ts_runtime_IntlLocale(ts_runtime_intlLanguageTag(ts_runtime_intlLocalePart(this.Id, "addLikelySubtags"), this.Tag))

    Minimize(*) {
        maximal := this.Maximize()
        if !RegExMatch(maximal.Tag, "^([a-z]+)-([A-Z][a-z]{3})-([A-Z]{2}|[0-9]{3})(.*)$", &fields)
            return maximal
        for suffix in ["", "-" . fields[3], "-" . fields[2]] {
            trial := ts_runtime_IntlLocale(fields[1] . suffix . fields[4])
            if trial.Maximize().Tag == maximal.Tag
                return trial
        }
        return maximal
    }

    Language => ts_runtime_intlLocalePart(this.Id, "getLanguage")
    Script => ts_runtime_intlLocalePart(this.Id, "getScript")
    Region => ts_runtime_intlLocalePart(this.Id, "getCountry")
    BaseName => ts_runtime_intlLanguageTag(ts_runtime_intlLocalePart(this.Id, "getBaseName"))
    Variants => RegExMatch(this.BaseName, "^(?:[a-z]+)(?:-[A-Z][a-z]{3})?(?:-[A-Z]{2}|-[0-9]{3})?-((?:[0-9][a-z0-9]{3}|[a-z0-9]{5,8})(?:-.+)?)$", &variants)
        ? variants[1] : ts_runtime_undefined()
    Calendar => this.Keywords.Get("ca", ts_runtime_undefined())
    Collation => this.Keywords.Get("co", ts_runtime_undefined())
    HourCycle => this.Keywords.Get("hc", ts_runtime_undefined())
    CaseFirst => this.Keywords.Get("kf", ts_runtime_undefined())
    Numeric => this.Keywords.Get("kn", "false") == ""
    NumberingSystem => this.Keywords.Get("nu", ts_runtime_undefined())
}

ts_runtime_intlKeywords(tag, &other := unset, &attributes := unset) {
    keys := Map()
    other := ""
    attributes := ""
    active := false
    key := ""
    for part in StrSplit(tag, "-") {
        if StrLen(part) == 1 {
            if part == "x" {
                other .= "-" . SubStr(tag, InStr(tag, "-x-") + 1)
                break
            }
            active := part == "u"
            if active
                continue
        }
        if !active
            other .= "-" . part
        else if StrLen(part) == 2 {
            key := part
            keys[key] := ""
        } else if key == ""
            attributes .= "-" . part
        else
            keys[key] .= (keys[key] == "" ? "" : "-") . part
    }
    other := SubStr(other, 2)
    return keys
}

ts_runtime_intlApplyLocaleOptions(tag, options) {
    keys := ts_runtime_intlKeywords(tag, &rest, &attributes)
    RegExMatch(rest, "^([a-zA-Z]+)(?:-([a-zA-Z]{4})(?=-|$))?(?:-([a-zA-Z]{2}|[0-9]{3})(?=-|$))?((?:-[a-zA-Z0-9]{4,8})*)(.*)$", &parts)
    base := ""
    for i, key in ["language", "script", "region", "variants"] {
        value := ts_runtime_intlOption(options, key, ts_runtime_undefined())
        if value == ts_runtime_undefined() {
            value := i == 4 ? SubStr(parts[i], 2) : parts[i]
            if value == ""
                continue
        } else {
            value := ts_runtime_stringCoerce(value)
            static patterns := ["[a-zA-Z]{2,3}|[a-zA-Z]{5,8}", "[a-zA-Z]{4}", "[a-zA-Z]{2}|[0-9]{3}",
                "(?:[a-zA-Z0-9]{5,8}|[0-9][a-zA-Z0-9]{3})(?:-(?:[a-zA-Z0-9]{5,8}|[0-9][a-zA-Z0-9]{3}))*"]
            if !RegExMatch(value, "\A(?:" . patterns[i] . ")\z")
                throw ts_runtime_RangeError("Invalid locale " . key)
        }
        base .= (i == 1 ? "" : "-") . value
    }
    static codes := ["ca", "co", "hc", "kf", "kn", "nu"]
    for i, key in ["calendar", "collation", "hourCycle", "caseFirst", "numeric", "numberingSystem"] {
        if i == 3 || i == 4 || i == 5 {
            value := ts_runtime_intlOption(options, key, ts_runtime_undefined())
            if value == ts_runtime_undefined()
                continue
            if i == 5
                value := ts_runtime_truthy(value) ? "" : "false"
            else {
                value := ts_runtime_stringCoerce(value)
                if !RegExMatch(value, i == 3 ? "\Ah(?:11|12|23|24)\z" : "\A(?:upper|lower|false)\z")
                    throw ts_runtime_RangeError("Invalid locale " . key)
            }
        } else {
            value := ts_runtime_intlUnicodeOption(options, key)
            if value == ts_runtime_undefined()
                continue
        }
        keys[codes[i]] := StrLower(value)
    }
    if keys.Count || attributes != "" {
        base .= "-u" . attributes
        for key, value in keys
            base .= "-" . key . (value == "" ? "" : "-" . value)
    }
    return ts_runtime_intlLocaleId(base . parts[5])
}

ts_runtime_intlUnwrap(value) {
    return IsObject(value) && ObjHasOwnProp(value, "ts_runtime_intlNative") ? value.ts_runtime_intlNative : value
}

${intlAliasRuntime}

ts_runtime_intlLocaleId(tag) {
    ts_runtime_loadIcu()
    if !RegExMatch(tag, "\A(?:[a-zA-Z]{2,3}|[a-zA-Z]{5,8})(?:-[a-zA-Z]{4})?(?:-[a-zA-Z]{2}|-[0-9]{3})?(?:-(?:[a-zA-Z0-9]{5,8}|[0-9][a-zA-Z0-9]{3}))*(?:-[a-zA-Z0-9](?:-[a-zA-Z0-9]{1,8})+)?\z")
        throw ts_runtime_RangeError("Invalid language tag")
    tag := ts_runtime_intlCanonicalInput(tag)
    capacity := Max(256, StrLen(tag) * 2 + 1)
    output := Buffer(capacity)
    parsed := 0
    status := 0
    DllCall("icu\uloc_forLanguageTag", "AStr", tag, "Ptr", output, "Int", capacity,
        "Int*", &parsed, "Int*", &status, "CDecl Int")
    if status > 0 || parsed != StrLen(tag)
        throw ts_runtime_RangeError("Invalid language tag")
    return StrGet(output, "UTF-8")
}

ts_runtime_intlLanguageTag(id, original := "") {
    capacity := Max(256, StrLen(id) * 2 + 1)
    output := Buffer(capacity)
    status := 0
    size := DllCall("icu\uloc_toLanguageTag", "AStr", id, "Ptr", output, "Int", capacity,
        "Int", 1, "Int*", &status, "CDecl Int")
    ts_runtime_intlCheck(status, "convert a locale to a language tag")
    tag := StrGet(output, size, "UTF-8")
    ; ICU versions differ in whether they elide true-valued Unicode keys.
    if RegExMatch(tag, "\A((?:(?!-x-).)*?-u-)((?:[a-z0-9]{2,8}-)*[a-z0-9]{2,8})(?=-[a-z0-9]-|$)", &extension) {
        keywords := RegExReplace(extension[2], "(^|-)(k[bchkn])-yes(?=-[a-z0-9]{2}-|-[a-z0-9]{2}$|$)", "$1$2")
        ; Older ICU emits yes for a bare key. Preserve explicitly supplied yes for non-boolean keys.
        if original == ""
            keywords := RegExReplace(keywords, "(^|-)([a-z0-9]{2})-yes(?=-[a-z0-9]{2}-|-[a-z0-9]{2}$|$)", "$1$2")
        else if InStr(keywords, "-yes") {
            supplied := ts_runtime_intlKeywords(StrLower(original))
            for key, value in supplied {
                if value == "" || value == "true"
                    keywords := RegExReplace(keywords, "(^|-)" . key . "-yes(?=-[a-z0-9]{2}-|-[a-z0-9]{2}$|$)", "$1" . key)
            }
        }
        keywords := RegExReplace(keywords, "(^|-)([a-z0-9]{2})-true(?=-[a-z0-9]{2}-|-[a-z0-9]{2}$|$)", "$1$2")
        tag := extension[1] . keywords . SubStr(tag, extension.Len + 1)
    }
    if RegExMatch(tag, "\A([a-z]+(?:-[A-Z][a-z]{3})?(?:-[A-Z]{2}|-[0-9]{3})?)((?:-[a-z0-9]{4,8}){2,})(.*)$", &parts)
        tag := parts[1] . "-" . Sort(SubStr(parts[2], 2), "D-") . parts[3]
    return tag
}

ts_runtime_intlLanguageDefault(language) {
    static defaults := Map()
    if !defaults.Count {
${Object.entries(languageGroups).map(([suffix, codes]) =>
    `        for code in StrSplit("${codes}", " ")\n            defaults[code] := "${suffix.slice(0, 1).toUpperCase() + suffix.slice(1, 5) + suffix.slice(5).toUpperCase()}"`).join('\n')}
    }
    return defaults.Get(language, "")
}

ts_runtime_intlLocalePart(id, operation) {
    if operation == "addLikelySubtags" && RegExMatch(id, "^([a-z]*)(?:_([a-zA-Z]{4}))?(?:_([A-Z]{2}|[0-9]{3}))?(.*)$", &fields) {
        language := fields[1] == "" ? "und" : fields[1]
        if StrLen(language) == 3 && language != "und" && fields[2] == "" && fields[3] == "" &&
            (suffix := ts_runtime_intlLanguageDefault(language)) != ""
            return language . "_" . StrReplace(suffix, "-", "_") . RegExReplace(fields[4], "^__", "_")
        if ts_runtime_intlLikelyTag(language) != "" {
            script := fields[2] == "" ? "" : "-" . fields[2]
            region := fields[3] == "" ? "" : "-" . fields[3]
            for candidate in [language . script . region, language . script, language . region, language] {
                expansion := ts_runtime_intlLikelyTag(candidate)
                if expansion != "" {
                    pieces := StrSplit(expansion, "-")
                    tail := RegExReplace(fields[4], "^__", "_")
                    return pieces[1] . "_" . (fields[2] == "" ? pieces[2] : fields[2]) . "_"
                        . (fields[3] == "" ? pieces[3] : fields[3]) . tail
                }
            }
        }
    }
    capacity := Max(256, StrLen(id) + 1)
    output := Buffer(capacity)
    status := 0
    size := DllCall("icu\uloc_" . operation, "AStr", id, "Ptr", output, "Int", capacity,
        "Int*", &status, "CDecl Int")
    ts_runtime_intlCheck(status, "read a locale subtag")
    if size
        return StrGet(output, size, "UTF-8")
    return operation == "getLanguage" ? "und" : operation == "getBaseName" || InStr(operation, "Subtags") ? "" : ts_runtime_undefined()
}

ts_runtime_intlCheck(status, operation) {
    if status > 0
        throw ts_runtime_RangeError("ICU could not " . operation . " (" . status . ")")
}

ts_runtime_loadIcu() {
    ; ICU returns pointers into the library's memory and handles used by later calls.
    static handle := DllCall("LoadLibraryExW", "Str", "icu.dll", "Ptr", 0, "UInt", 0x800, "Ptr")
    if !handle
        throw Error("Windows ICU could not be loaded", -1, A_LastError)
    return handle
}`

export const intlLocalesRuntime = String.raw`ts_runtime_intlDigitSets() {
    static digits := Map(${Object.entries(numberingDigits).flat().map(value => JSON.stringify(value)).join(', ')})
    return digits
}

ts_runtime_intlCachedLocale(value) {
    static cache := Map()
    if Type(value) != "String" || ts_runtime_stringHasNul(&value)
        return ts_runtime_IntlLocale(value)
    if cache.Has(value)
        return cache[value]
    if cache.Count >= 2048
        cache.Clear()
    return cache[value] := ts_runtime_IntlLocale(value)
}

ts_runtime_intlLocaleList(value) {
    result := []
    if value == ts_runtime_undefined()
        return result
    if ts_runtime_isNullish(value)
        throw TypeError("Expected locales")
    value := ts_runtime_intlUnwrap(value)
    if value is ts_runtime_IntlLocale || Type(value) == "String"
        return [ts_runtime_intlCachedLocale(value)]
    value := ts_runtime_objectConvert(value)
    length := Max(0, Min(9007199254740991, ts_runtime_toInteger(ts_runtime_dynamicRead(value, "length"))))
    seen := Map()
    Loop length {
        key := String(A_Index - 1)
        if !ts_runtime_dynamicHas(key, value)
            continue
        item := ts_runtime_intlUnwrap(ts_runtime_dynamicRead(value, key))
        if ts_runtime_isObjectValue(item) && !(item is ts_runtime_IntlLocale)
            item := ts_runtime_stringCoerce(item)
        locale := ts_runtime_intlCachedLocale(item)
        if !seen.Has(locale.Tag) {
            result.Push(locale)
            seen[locale.Tag] := true
        }
    }
    return result
}

ts_runtime_intlGetCanonicalLocales(value := unset, *) {
    result := []
    for locale in ts_runtime_intlLocaleList(value ?? ts_runtime_undefined())
        result.Push(locale.Tag)
    return result
}

ts_runtime_intlLookup(locale, available) {
    id := ts_runtime_intlLocalePart(locale.Id, "getBaseName")
    if !available.Has(id) && RegExMatch(id, "^[a-z]+_([A-Z]{2}|[0-9]{3})$") {
        expanded := ts_runtime_intlLocalePart(id, "addLikelySubtags")
        if available.Has(expanded)
            return id
    }
    while id != "" {
        if available.Has(id)
            return id
        split := InStr(id, "_", true, -1)
        id := split ? SubStr(id, 1, split - 1) : ""
    }
    return ""
}

ts_runtime_intlAvailable(service) {
    ts_runtime_loadIcu()
    static inventories := Map()
    if !inventories.Has(service) {
        items := Map()
        total := DllCall("icu\" . service . "_countAvailable", "CDecl Int")
        Loop total {
            address := DllCall("icu\" . service . "_getAvailable", "Int", A_Index - 1, "CDecl Ptr")
            if address
                items[StrGet(address, "UTF-8")] := true
        }
        inventories[service] := items
    }
    return inventories[service]
}

ts_runtime_intlResolveList(locales, available, &matched := unset) {
    matched := false
    for locale in locales {
        if id := ts_runtime_intlLookup(locale, available) {
            matched := locale
            return id
        }
    }
    return StrGet(DllCall("icu\uloc_getDefault", "CDecl Ptr"), "UTF-8")
}

ts_runtime_intlSupported(localeList, available, options := unset) {
    locales := ts_runtime_intlLocaleList(localeList)
    ts_runtime_intlLocaleMatcher(ts_runtime_intlOptions(options?))
    tags := []
    for locale in locales {
        if ts_runtime_intlLookup(locale, available) != ""
            tags.Push(locale.Tag)
    }
    return tags
}

ts_runtime_intlOptions(options := unset) {
    options := options ?? ts_runtime_undefined()
    if options == ts_runtime_null()
        throw TypeError("Intl options cannot be null")
    return options == ts_runtime_undefined() ? options : ts_runtime_objectConvert(options)
}

ts_runtime_intlLocaleMatcher(options) {
    static choices := Map("lookup", true, "best fit", true)
    ts_runtime_intlChoice(options, "localeMatcher", "best fit", choices)
}

ts_runtime_intlUnicodeOption(options, key) {
    value := ts_runtime_intlOption(options, key, ts_runtime_undefined())
    if value == ts_runtime_undefined()
        return value
    value := ts_runtime_stringCoerce(value)
    if !RegExMatch(value, "\A[A-Za-z0-9]{3,8}(?:-[A-Za-z0-9]{3,8})*\z")
        throw ts_runtime_RangeError("Invalid Intl " . key)
    return value
}

ts_runtime_intlLocaleKeyword(locale, key) {
    output := Buffer(Max(256, StrLen(locale) + 1))
    status := 0
    size := DllCall("icu\uloc_getKeywordValue", "AStr", locale, "AStr", key, "Ptr", output,
        "Int", output.Size, "Int*", &status, "CDecl Int")
    ts_runtime_intlCheck(status, "read a locale keyword")
    return size ? StrGet(output, size, "UTF-8") : ""
}

ts_runtime_intlOption(options, key, fallback) {
    if options == ts_runtime_null()
        throw TypeError("Intl options cannot be null")
    if ts_runtime_isObjectValue(options) {
        value := ts_runtime_dynamicRead(options, key)
        if value != ts_runtime_undefined()
            return value
    }
    return fallback
}

ts_runtime_intlChoice(options, key, fallback, choices) {
    value := ts_runtime_stringCoerce(ts_runtime_intlOption(options, key, fallback))
    if ts_runtime_stringHasNul(&value) || !choices.Has(value)
        throw ts_runtime_RangeError("Invalid Intl " . key)
    return value
}`

export const intlSegmenterRuntime = String.raw`class ts_runtime_IntlSegmenter {
    __New(locales := unset, options := unset) {
        requested := ts_runtime_intlLocaleList(locales ?? ts_runtime_undefined())
        options := ts_runtime_intlOptions(options?)
        ts_runtime_intlLocaleMatcher(options)
        this.LocaleId := ts_runtime_intlResolveList(requested, ts_runtime_intlAvailable("ubrk"))
        types := Map("grapheme", 0, "word", 1, "sentence", 3)
        this.Granularity := ts_runtime_intlChoice(options ?? ts_runtime_undefined(), "granularity", "grapheme", types)
        this.BreakType := types[this.Granularity]
    }

    ResolvedOptions(*) {
        return ts_runtime_RecordMap("locale", ts_runtime_intlLanguageTag(this.LocaleId), "granularity", this.Granularity)
    }

    Segment(value := unset, extra*) {
        input := ts_runtime_stringCoerce(value ?? ts_runtime_undefined())
        status := 0
        boundaries := []
        iterator := DllCall("icu\ubrk_open", "Int", this.BreakType, "AStr", this.LocaleId,
            "Ptr", StrPtr(input), "Int", StrLen(input), "Int*", &status, "CDecl Ptr")
        try {
            ts_runtime_intlCheck(status, "create a text break iterator")
            start := DllCall("icu\ubrk_first", "Ptr", iterator, "CDecl Int")
            while (finish := DllCall("icu\ubrk_next", "Ptr", iterator, "CDecl Int")) >= 0 {
                isWord := this.BreakType == 1 && DllCall("icu\ubrk_getRuleStatus", "Ptr", iterator, "CDecl Int") >= 100
                boundaries.Push([start, finish, isWord])
                start := finish
            }
        } finally {
            if iterator
                DllCall("icu\ubrk_close", "Ptr", iterator, "CDecl")
        }
        word := this.BreakType == 1
        static prototype := ts_runtime_segmentsPrototype()
        segments := ts_runtime_RecordMap()
        segments.PrototypeLink := prototype
        segments.ts_runtime_segments := {Input: input, Boundaries: boundaries, Word: word}
        return segments
    }
}

ts_runtime_intlSegmenterSupportedLocales(locales := unset, options := unset, extra*) {
    return ts_runtime_intlSupported(locales ?? ts_runtime_undefined(), ts_runtime_intlAvailable("ubrk"), options?)
}

ts_runtime_segmentRecord(input, span, word) {
    index := span[1]
    result := ts_runtime_RecordMap("segment", SubStr(input, index + 1, span[2] - index),
        "index", Float(index), "input", input)
    if word
        result.SetData("isWordLike", span[3])
    return result
}

ts_runtime_segmentsPrototype() {
    prototype := ts_runtime_RecordMap()
    ts_runtime_intrinsicProperty(prototype, ts_runtime_wellKnownSymbol("iterator"),
        ts_runtime_IntrinsicFunction("[Symbol.iterator]", 0.0, ts_runtime_iterateSegments, false, true), true, true)
    ts_runtime_intrinsicProperty(prototype, "containing",
        ts_runtime_IntrinsicFunction("containing", 1.0, ts_runtime_segmentContaining, false, true), true, true)
    return prototype
}

ts_runtime_segmentState(receiver) {
    if !IsObject(receiver) || !ObjHasOwnProp(receiver, "ts_runtime_segments")
        throw TypeError("Invalid Segments receiver")
    return receiver.ts_runtime_segments
}

ts_runtime_iterateSegments(receiver, *) {
    state := ts_runtime_segmentState(receiver)
    return ts_runtime_SegmentIterator(state.Input, state.Boundaries, state.Word)
}

class ts_runtime_SegmentIterator {
    __New(input, boundaries, word) {
        this.Input := input
        this.Boundaries := boundaries
        this.Word := word
        this.Index := 0
    }

    Next(*) {
        this.Index += 1
        if this.Index > this.Boundaries.Length
            return Map("done", true, "value", ts_runtime_undefined())
        item := ts_runtime_segmentRecord(this.Input, this.Boundaries[this.Index], this.Word)
        return Map("done", false, "value", item)
    }
}

ts_runtime_segmentContaining(receiver, value := unset, extra*) {
    state := ts_runtime_segmentState(receiver)
    index := ts_runtime_toInteger(value ?? ts_runtime_undefined())
    for span in state.Boundaries {
        if index >= span[1] && index < span[2]
            return ts_runtime_segmentRecord(state.Input, span, state.Word)
    }
    return ts_runtime_undefined()
}`

export const intlListFormatRuntime = String.raw`class ts_runtime_IntlListFormat {
    __New(locales := unset, options := unset, extra*) {
        requested := ts_runtime_intlLocaleList(locales ?? ts_runtime_undefined())
        if IsSet(options) && options != ts_runtime_undefined() && !ts_runtime_isObjectValue(options)
            throw TypeError("Intl.ListFormat requires an options object")
        settings := ts_runtime_intlOptions(options?)
        ts_runtime_intlLocaleMatcher(settings)
        this.LocaleId := ts_runtime_intlResolveList(requested, ts_runtime_intlAvailable("uloc"))
        styles := Map("long", "", "short", "-short", "narrow", "-narrow")
        types := Map("conjunction", "standard", "disjunction", "or", "unit", "unit")
        this.Type := ts_runtime_intlChoice(settings, "type", "conjunction", types)
        this.Style := ts_runtime_intlChoice(settings, "style", "long", styles)
        style := types[this.Type] . styles[this.Style]
        this.Patterns := Map()
        for field in ["2", "start", "middle", "end"]
            this.Patterns[field] := ts_runtime_intlListPattern(this.LocaleId, style, field)
    }

    ResolvedOptions(*) => ts_runtime_RecordMap("locale", ts_runtime_intlLanguageTag(this.LocaleId),
        "type", this.Type, "style", this.Style)

    Format(list := unset, extra*) {
        output := ""
        for part in this.FormatToParts(list?)
            output .= part["value"]
        return output
    }

    FormatToParts(list := unset, extra*) {
        if !IsSet(list) || list == ts_runtime_undefined()
            return []
        iterator := ts_runtime_syncIterator(list)
        elements := []
        Loop {
            item := iterator.Next()
            if ts_runtime_iteratorDone(item)
                break
            value := ts_runtime_iteratorValue(item)
            if Type(value) != "String" {
                error := TypeError("Intl.ListFormat expects an iterable of strings")
                try iterator.Close()
                throw error
            }
            elements.Push([ts_runtime_RecordMap("type", "element", "value", value)])
        }
        if elements.Length <= 1
            return elements.Length ? elements[1] : []
        if elements.Length == 2
            return ts_runtime_intlApplyListPattern(this.Patterns["2"], elements[1], elements[2])
        parts := ts_runtime_intlApplyListPattern(this.Patterns["start"], elements[1], elements[2])
        Loop elements.Length - 3
            parts := ts_runtime_intlApplyListPattern(this.Patterns["middle"], parts, elements[A_Index + 2])
        return ts_runtime_intlApplyListPattern(this.Patterns["end"], parts, elements[elements.Length])
    }
}

ts_runtime_intlListFormatSupportedLocales(locales := unset, options := unset, extra*) {
    return ts_runtime_intlSupported(locales ?? ts_runtime_undefined(), ts_runtime_intlAvailable("uloc"), options?)
}

ts_runtime_intlListPattern(locale, style, field) {
    id := locale == "" ? "root" : locale
    Loop {
        status := 0
        resource := DllCall("icu\ures_open", "Ptr", 0, "AStr", id, "Int*", &status, "CDecl Ptr")
        table := 0
        selected := 0
        try {
            if status <= 0
                table := DllCall("icu\ures_getByKey", "Ptr", resource, "AStr", "listPattern", "Ptr", 0,
                    "Int*", &status, "CDecl Ptr")
            if status <= 0
                selected := DllCall("icu\ures_getByKey", "Ptr", table, "AStr", style, "Ptr", 0,
                    "Int*", &status, "CDecl Ptr")
            if status <= 0 {
                size := 0
                address := DllCall("icu\ures_getStringByKey", "Ptr", selected, "AStr", field,
                    "Int*", &size, "Int*", &status, "CDecl Ptr")
                if status <= 0 && address && size > 0
                    return StrGet(address, size, "UTF-16")
            }
        } finally {
            for handle in [selected, table, resource] {
                if handle
                    DllCall("icu\ures_close", "Ptr", handle, "CDecl")
            }
        }
        if id == "root"
            throw ts_runtime_RangeError("ICU list pattern is unavailable")
        position := InStr(id, "_", true, -1)
        id := position ? SubStr(id, 1, position - 1) : "root"
    }
}

ts_runtime_intlApplyListPattern(pattern, first, second) {
    result := []
    position := 1
    while boundary := RegExMatch(pattern, "\{([01])\}", &match, position) {
        if boundary > position
            result.Push(ts_runtime_RecordMap("type", "literal", "value", SubStr(pattern, position, boundary - position)))
        parts := match[1] == "0" ? first : second
        result.Push(parts*)
        position := boundary + match.Len(0)
    }
    if position <= StrLen(pattern)
        result.Push(ts_runtime_RecordMap("type", "literal", "value", SubStr(pattern, position)))
    return result
}`
