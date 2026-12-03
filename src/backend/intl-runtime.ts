export const intlLocaleRuntime = String.raw`class ts_runtime_IntlLocale {
    __New(tag, extra*) {
        if tag is ts_runtime_IntlLocale {
            this.Id := tag.Id
            this.Tag := tag.Tag
            return
        }
        if Type(tag) != "String"
            throw TypeError("Intl.Locale requires a language tag")
        this.Id := ts_runtime_intlLocaleId(tag)
        this.Tag := ts_runtime_intlLanguageTag(this.Id)
    }

    ToString(*) => this.Tag
    ts_runtime_toStringMember(*) => this.Tag

    Language => ts_runtime_intlLocalePart(this.Id, "getLanguage")
    Script => ts_runtime_intlLocalePart(this.Id, "getScript")
    Region => ts_runtime_intlLocalePart(this.Id, "getCountry")
    BaseName => ts_runtime_intlLanguageTag(ts_runtime_intlLocalePart(this.Id, "getBaseName"))
}

ts_runtime_intlLocaleId(tag) {
    ts_runtime_loadIcu()
    if !RegExMatch(tag, "\A[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*\z")
        throw ts_runtime_RangeError("Invalid language tag")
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

ts_runtime_intlLanguageTag(id) {
    capacity := Max(256, StrLen(id) * 2 + 1)
    output := Buffer(capacity)
    status := 0
    size := DllCall("icu\uloc_toLanguageTag", "AStr", id, "Ptr", output, "Int", capacity,
        "Int", 1, "Int*", &status, "CDecl Int")
    ts_runtime_intlCheck(status, "convert a locale to a language tag")
    return StrGet(output, size, "UTF-8")
}

ts_runtime_intlLocalePart(id, operation) {
    capacity := Max(256, StrLen(id) + 1)
    output := Buffer(capacity)
    status := 0
    size := DllCall("icu\uloc_" . operation, "AStr", id, "Ptr", output, "Int", capacity,
        "Int*", &status, "CDecl Int")
    ts_runtime_intlCheck(status, "read a locale subtag")
    if size
        return StrGet(output, size, "UTF-8")
    return operation == "getLanguage" ? "und" : operation == "getBaseName" ? "" : ts_runtime_undefined()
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
}`

export const intlLocalesRuntime = String.raw`ts_runtime_intlLocaleList(value) {
    result := []
    if value == ts_runtime_undefined()
        return result
    if ts_runtime_isNullish(value)
        throw TypeError("Expected locales")
    if value is ts_runtime_IntlLocale || Type(value) == "String"
        return [ts_runtime_IntlLocale(value)]
    if !(value is Array)
        throw TypeError("Expected a locale or an array of locales")
    seen := Map()
    Loop value.Length {
        if !value.Has(A_Index)
            continue
        item := value[A_Index]
        if IsObject(item) && !(item is ts_runtime_IntlLocale) && !ts_runtime_isNullish(item)
            item := ts_runtime_stringCoerce(item)
        locale := ts_runtime_IntlLocale(item)
        if !seen.Has(locale.Tag) {
            result.Push(locale)
            seen[locale.Tag] := true
        }
    }
    return result
}

ts_runtime_intlLookup(locale, available) {
    id := ts_runtime_intlLocalePart(locale.Id, "getBaseName")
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

ts_runtime_intlResolve(localeList, available) {
    for locale in ts_runtime_intlLocaleList(localeList) {
        if id := ts_runtime_intlLookup(locale, available)
            return id
    }
    return StrGet(DllCall("icu\uloc_getDefault", "CDecl Ptr"), "UTF-8")
}

ts_runtime_intlSupported(localeList, available) {
    tags := []
    for locale in ts_runtime_intlLocaleList(localeList) {
        if ts_runtime_intlLookup(locale, available) != ""
            tags.Push(locale.Tag)
    }
    return tags
}`

export const intlSegmenterRuntime = String.raw`class ts_runtime_IntlSegmenter {
    __New(locales := unset, options := unset) {
        this.LocaleId := ts_runtime_intlResolve(locales ?? ts_runtime_undefined(), ts_runtime_intlAvailable("ubrk"))
        granularity := ts_runtime_undefined()
        if IsSet(options) && options != ts_runtime_undefined() {
            if ts_runtime_isNullish(options)
                throw TypeError("Intl.Segmenter options must be an object")
            if options is Map && options.Has("granularity")
                granularity := options["granularity"]
        }
        this.Granularity := granularity == ts_runtime_undefined() ? "grapheme" : ts_runtime_stringCoerce(granularity)
        types := Map("grapheme", 0, "word", 1, "sentence", 3)
        if !types.Has(this.Granularity)
            throw ts_runtime_RangeError("Invalid segmentation granularity")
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
        iterable := ts_runtime_receiverFunction(ts_runtime_iterateSegments.Bind(input, boundaries, word))
        containing := ts_runtime_receiverFunction(ts_runtime_segmentContaining.Bind(input, boundaries, word))
        return ts_runtime_RecordMap(ts_runtime_wellKnownSymbol("iterator"), iterable, "containing", containing)
    }
}

ts_runtime_intlSegmenterSupportedLocales(locales := unset, extra*) {
    return ts_runtime_intlSupported(locales ?? ts_runtime_undefined(), ts_runtime_intlAvailable("ubrk"))
}

ts_runtime_segmentRecord(input, span, word) {
    index := span[1]
    result := ts_runtime_RecordMap("segment", SubStr(input, index + 1, span[2] - index),
        "index", Float(index), "input", input)
    if word
        result.SetData("isWordLike", span[3])
    return result
}

ts_runtime_iterateSegments(input, boundaries, word, receiver, *) {
    return ts_runtime_SegmentIterator(input, boundaries, word)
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

ts_runtime_segmentContaining(input, boundaries, word, receiver, value := unset, extra*) {
    index := ts_runtime_toInteger(value ?? ts_runtime_undefined())
    for span in boundaries {
        if index >= span[1] && index < span[2]
            return ts_runtime_segmentRecord(input, span, word)
    }
    return ts_runtime_undefined()
}`
