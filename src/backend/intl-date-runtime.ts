export const intlDateFormatRuntime = String.raw`class ts_runtime_IntlDateTimeFormat {
    __New(locales := unset, options := unset, defaults := "auto", extra*) {
        requested := ts_runtime_intlLocaleList(locales ?? ts_runtime_undefined())
        settings := ts_runtime_intlOptions(options?)
        ts_runtime_intlLocaleMatcher(settings)
        undefined := ts_runtime_undefined()
        calendar := ts_runtime_intlUnicodeOption(settings, "calendar")
        system := ts_runtime_intlUnicodeOption(settings, "numberingSystem")
        hour12 := ts_runtime_intlOption(settings, "hour12", undefined)
        cycle := ts_runtime_intlOption(settings, "hourCycle", undefined)
        if cycle != undefined {
            cycle := ts_runtime_stringCoerce(cycle)
            if !RegExMatch(cycle, "\Ah(?:11|12|23|24)\z")
                throw ts_runtime_RangeError("Invalid hour cycle")
        }
        base := ts_runtime_intlResolveList(requested, ts_runtime_intlAvailable("udat"), &matched)
        tag := ts_runtime_intlLanguageTag(base)
        keywords := matched ? matched.Keywords : Map()
        extension := ""
        ca := keywords.Get("ca", "")
        if calendar == undefined || !ts_runtime_intlCalendarSupported(calendar)
            calendar := ca
        calendar := ts_runtime_intlDateCalendar(base, calendar)
        if ca == calendar
            extension .= "-ca-" . calendar
        hc := keywords.Get("hc", "")
        if hour12 != undefined
            cycle := ts_runtime_truthy(hour12) ? (RegExMatch(tag, "^ja(-|$)") ? "h11" : "h12") : "h23"
        else if cycle == undefined && RegExMatch(hc, "\Ah(?:11|12|23|24)\z")
            cycle := hc
        if cycle == hc && hour12 == undefined
            extension .= "-hc-" . cycle
        nu := keywords.Get("nu", "")
        if system == undefined || !ts_runtime_intlSupportsNumberingSystem(system)
            system := nu
        if !ts_runtime_intlSupportsNumberingSystem(system)
            system := ts_runtime_intlNumberingSystem(base)
        else if system == nu
            extension .= "-nu-" . system
        this.Digits := ts_runtime_intlFallbackDigits(system)
        this.LocaleId := ts_runtime_intlLocaleId(tag . "-u-ca-" . calendar . "-nu-" . (this.Digits == "" ? system : "latn"))
        this.TimeZone := ts_runtime_intlTimeZone(ts_runtime_intlOption(settings, "timeZone", undefined))
        zone := RegExMatch(this.TimeZone, "^[+-]") ? "GMT" . this.TimeZone : this.TimeZone
        this.Zone := zone
        this.Options := ts_runtime_RecordMap("locale", tag . (extension == "" ? "" : "-u" . extension),
            "calendar", calendar, "numberingSystem", system, "timeZone", this.TimeZone)
        if cycle == undefined {
            sample := ts_runtime_intlDatePattern(this.LocaleId, "j")
            cycle := InStr(sample, "h", true) ? "h12" : InStr(sample, "K", true) ? "h11" : "h23"
        }
        this.Skeleton := ts_runtime_intlDateSkeleton(settings, this.Options, defaults, cycle, &style)
        pattern := style ? ts_runtime_intlStylePattern(this.LocaleId, style, zone, cycle)
            : ts_runtime_intlDatePattern(this.LocaleId, this.Skeleton)
        if !style && this.Options.Get("hour", "") == "2-digit"
            pattern := RegExReplace(pattern, "(?<![hHkK])([hHkK])(?![hHkK])", "$1$1")
        if style && RegExMatch(pattern, "(?<!y)yy(?!y)")
            this.Skeleton := RegExReplace(this.Skeleton, "y+", "yy")
        status := 0
        this.Handle := DllCall("icu\udat_open", "Int", -2, "Int", -2, "AStr", this.LocaleId,
            "WStr", this.Zone, "Int", -1, "WStr", pattern, "Int", StrLen(pattern), "Int*", &status, "CDecl Ptr")
        ts_runtime_intlCheck(status, "open a date formatter")
        if calendar == "gregory" || calendar == "iso8601" {
            current := DllCall("icu\udat_getCalendar", "Ptr", this.Handle, "CDecl Ptr")
            copy := DllCall("icu\ucal_clone", "Ptr", current, "Int*", &status, "CDecl Ptr")
            try {
                ts_runtime_intlCheck(status, "clone the date calendar")
                DllCall("icu\ucal_setGregorianChange", "Ptr", copy, "Double", -8640000000000000.0, "Int*", &status, "CDecl")
                ts_runtime_intlCheck(status, "configure the proleptic Gregorian calendar")
                DllCall("icu\udat_setCalendar", "Ptr", this.Handle, "Ptr", copy, "CDecl")
            } finally {
                if copy
                    DllCall("icu\ucal_close", "Ptr", copy, "CDecl")
            }
        }
    }

    __Delete() {
        if this.HasOwnProp("Handle") && this.Handle
            DllCall("icu\udat_close", "Ptr", this.Handle, "CDecl")
        if this.HasOwnProp("Interval") && this.Interval
            DllCall("icu\udtitvfmt_close", "Ptr", this.Interval, "CDecl")
    }
}

ts_runtime_IntlDateTimeFormat_ResolvedOptions(self, *) => self.Options.Clone()
ts_runtime_IntlDateTimeFormat_Format(self, value := unset, extra*) => ts_runtime_intlTranslateDigits(ts_runtime_IntlDateTimeFormat_Read(self, ts_runtime_intlDateTime(value?), 0), self.Digits)

ts_runtime_IntlDateTimeFormat_FormatToParts(self, value := unset, extra*) {
    return ts_runtime_intlDigitParts(ts_runtime_IntlDateTimeFormat_Parts(self, ts_runtime_intlDateTime(value?)), self.Digits)
}

ts_runtime_IntlDateTimeFormat_FormatRange(self, first := unset, last := unset, extra*) {
    if !IsSet(first) || !IsSet(last) || first == ts_runtime_undefined() || last == ts_runtime_undefined()
        throw TypeError("Date interval endpoints are required")
    start := ts_runtime_intlDateTime(first, true)
    finish := ts_runtime_intlDateTime(last, true)
    return ts_runtime_intlTranslateDigits(start == finish ? ts_runtime_IntlDateTimeFormat_Read(self, start, 0) : ts_runtime_IntlDateTimeFormat_RangeText(self, start, finish), self.Digits)
}

ts_runtime_IntlDateTimeFormat_FormatRangeToParts(self, first := unset, last := unset, extra*) {
    if !IsSet(first) || !IsSet(last) || first == ts_runtime_undefined() || last == ts_runtime_undefined()
        throw TypeError("Date interval endpoints are required")
    start := ts_runtime_intlDateTime(first, true)
    finish := ts_runtime_intlDateTime(last, true)
    text := start == finish ? ts_runtime_IntlDateTimeFormat_Read(self, start, 0) : ts_runtime_IntlDateTimeFormat_RangeText(self, start, finish)
    return ts_runtime_intlDigitParts(ts_runtime_intlDateRangeParts(text, ts_runtime_IntlDateTimeFormat_Parts(self, start), ts_runtime_IntlDateTimeFormat_Parts(self, finish)), self.Digits)
}

ts_runtime_IntlDateTimeFormat_Read(self, time, fields) {
    status := 0
    capacity := 128
    Loop {
        output := Buffer(capacity * 2)
        size := DllCall("icu\udat_formatForFields", "Ptr", self.Handle, "Double", time, "Ptr", output,
            "Int", capacity, "Ptr", fields, "Int*", &status, "CDecl Int")
        if status != 15 {
            ts_runtime_intlCheck(status, "format a date")
            return size ? StrGet(output, size, "UTF-16") : ""
        }
        capacity := size + 1
        status := 0
    }
}

ts_runtime_IntlDateTimeFormat_Parts(self, time) {
    status := 0
    fields := DllCall("icu\ufieldpositer_open", "Int*", &status, "CDecl Ptr")
    try {
        ts_runtime_intlCheck(status, "open a date field iterator")
        text := ts_runtime_IntlDateTimeFormat_Read(self, time, fields)
        spans := Map()
        start := 0
        finish := 0
        while (field := DllCall("icu\ufieldpositer_next", "Ptr", fields, "Int*", &start, "Int*", &finish, "CDecl Int")) >= 0 {
            if start < finish
                spans[start] := [finish, ts_runtime_intlDateField(field)]
        }
        parts := []
        index := 0
        for start, span in spans {
            if start < index
                continue
            if start > index
                parts.Push(ts_runtime_RecordMap("type", "literal", "value", SubStr(text, index + 1, start - index)))
            parts.Push(ts_runtime_RecordMap("type", span[2], "value", SubStr(text, start + 1, span[1] - start)))
            index := span[1]
        }
        if index < StrLen(text)
            parts.Push(ts_runtime_RecordMap("type", "literal", "value", SubStr(text, index + 1)))
        return parts
    } finally {
        if fields
            DllCall("icu\ufieldpositer_close", "Ptr", fields, "CDecl")
    }
}

ts_runtime_IntlDateTimeFormat_RangeText(self, first, last) {
    single := ts_runtime_IntlDateTimeFormat_Read(self, first, 0)
    ending := ts_runtime_IntlDateTimeFormat_Read(self, last, 0)
    if single == ending
        return single
    text := ts_runtime_IntlDateTimeFormat_IntervalText(self, first, last)
    if text != single && text != ending
        return text
    ; Older ICU compares only whole seconds when selecting an interval pattern.
    probe := first + 10000
    other := ts_runtime_IntlDateTimeFormat_Read(self, probe, 0)
    sample := ts_runtime_IntlDateTimeFormat_IntervalText(self, first, probe)
    separator := " – "
    if SubStr(sample, 1, StrLen(single)) == single && SubStr(sample, -StrLen(other)) == other &&
        StrLen(sample) > StrLen(single) + StrLen(other)
        separator := SubStr(sample, StrLen(single) + 1, StrLen(sample) - StrLen(single) - StrLen(other))
    return single . separator . ending
}

ts_runtime_IntlDateTimeFormat_IntervalText(self, first, last) {
    if !self.HasOwnProp("Interval") {
        status := 0
        self.Interval := DllCall("icu\udtitvfmt_open", "AStr", self.LocaleId, "WStr", self.Skeleton, "Int", -1,
            "WStr", self.Zone, "Int", -1, "Int*", &status, "CDecl Ptr")
        ts_runtime_intlCheck(status, "open a date interval formatter")
    }
    status := 0
    capacity := 128
    Loop {
        output := Buffer(capacity * 2)
        size := DllCall("icu\udtitvfmt_format", "Ptr", self.Interval, "Double", first, "Double", last,
            "Ptr", output, "Int", capacity, "Ptr", 0, "Int*", &status, "CDecl Int")
        if status != 15 {
            ts_runtime_intlCheck(status, "format a date interval")
            return size ? StrGet(output, size, "UTF-16") : ""
        }
        capacity := size + 1
        status := 0
    }
}

ts_runtime_intlDateTimeFormatSupportedLocales(locales := unset, options := unset, extra*) {
    return ts_runtime_intlSupported(locales ?? ts_runtime_undefined(), ts_runtime_intlAvailable("udat"), options?)
}

ts_runtime_intlDateString(defaults, value, locales := unset, options := unset, extra*) {
    if !ts_runtime_numberIsFinite(value.Time)
        return "Invalid Date"
    return ts_runtime_IntlDateTimeFormat_Format(ts_runtime_IntlDateTimeFormat(locales?, options?, defaults), value)
}

ts_runtime_intlDateTime(value := unset, required := false) {
    if !IsSet(value) || value == ts_runtime_undefined() {
        if required
            throw TypeError("Date interval endpoints are required")
        return ts_runtime_dateNow()
    }
    time := value is ts_runtime_Date ? value.Time : ts_runtime_dateNumber(value)
    time := ts_runtime_dateClip(time)
    if !ts_runtime_numberIsFinite(time)
        throw ts_runtime_RangeError("Invalid time value")
    return time
}

ts_runtime_intlTimeZone(value) {
    output := Buffer(256)
    status := 0
    if value == ts_runtime_undefined()
        size := DllCall("icu\ucal_getDefaultTimeZone", "Ptr", output, "Int", 128, "Int*", &status, "CDecl Int")
    else {
        zone := ts_runtime_stringCoerce(value)
        if RegExMatch(zone, "^([+-])([01][0-9]|2[0-3])(?::?([0-5][0-9]))?$", &offset) {
            minutes := offset[3] == "" ? "00" : offset[3]
            sign := offset[2] == "00" && minutes == "00" ? "+" : offset[1]
            return sign . offset[2] . ":" . minutes
        }
        if ts_runtime_stringHasNul(&zone)
            throw ts_runtime_RangeError("Invalid time zone: " . zone)
        static identifiers := Map()
        if !identifiers.Count {
            identifiers.CaseSense := false
            list := DllCall("icu\ucal_openTimeZones", "Int*", &status, "CDecl Ptr")
            try {
                ts_runtime_intlCheck(status, "open time zone identifiers")
                while address := DllCall("icu\uenum_next", "Ptr", list, "Ptr", 0, "Int*", &status, "CDecl Ptr") {
                    id := StrGet(address, "UTF-8")
                    if ts_runtime_intlTimeZoneName(id)
                        identifiers[id] := id
                }
                ts_runtime_intlCheck(status, "read time zone identifiers")
            } finally {
                if list
                    DllCall("icu\uenum_close", "Ptr", list, "CDecl")
            }
        }
        if !identifiers.Has(zone)
            throw ts_runtime_RangeError("Invalid time zone: " . zone)
        zone := identifiers[zone]
        system := 0
        size := DllCall("icu\ucal_getCanonicalTimeZoneID", "WStr", zone, "Int", StrLen(zone),
            "Ptr", output, "Int", 128, "Char*", &system, "Int*", &status, "CDecl Int")
        if !system
            throw ts_runtime_RangeError("Invalid time zone: " . zone)
    }
    ts_runtime_intlCheck(status, "resolve a time zone")
    zone := StrGet(output, size, "UTF-16")
    return ts_runtime_intlCanonicalValue("timeZone", zone)
}

ts_runtime_intlCalendarSupported(calendar) {
    static available := Map()
    if !available.Count {
        for value in ts_runtime_intlSupportedValues("calendar")
            available[value] := true
    }
    return calendar != "" && available.Has(ts_runtime_intlCanonicalValue("calendar", StrLower(calendar)))
}

ts_runtime_intlDateCalendar(locale, calendar) {
    if ts_runtime_intlCalendarSupported(calendar)
        return ts_runtime_intlCanonicalValue("calendar", StrLower(calendar))
    status := 0
    list := DllCall("icu\ucal_getKeywordValuesForLocale", "AStr", "calendar", "AStr", locale,
        "Char", 1, "Int*", &status, "CDecl Ptr")
    try {
        ts_runtime_intlCheck(status, "resolve calendar")
        item := DllCall("icu\uenum_next", "Ptr", list, "Ptr", 0, "Int*", &status, "CDecl Ptr")
        ts_runtime_intlCheck(status, "read default calendar")
        return item ? ts_runtime_intlCanonicalValue("calendar", StrGet(item, "UTF-8")) : "gregory"
    } finally {
        if list
            DllCall("icu\uenum_close", "Ptr", list, "CDecl")
    }
}

ts_runtime_intlStylePattern(locale, style, zone, cycle) {
    status := 0
    handle := DllCall("icu\udat_open", "Int", style[2], "Int", style[1], "AStr", locale,
        "WStr", zone, "Int", -1, "Ptr", 0, "Int", 0, "Int*", &status, "CDecl Ptr")
    try {
        ts_runtime_intlCheck(status, "open date style")
        output := Buffer(1024)
        size := DllCall("icu\udat_toPattern", "Ptr", handle, "Char", 0, "Ptr", output,
            "Int", 512, "Int*", &status, "CDecl Int")
        ts_runtime_intlCheck(status, "read date style")
        pattern := StrGet(output, size, "UTF-16")
        if style[2] != -1 && (cycle == "h11" || cycle == "h12") != !!RegExMatch(pattern, "[hK]")
            return ts_runtime_intlDatePattern(locale, style[3])
        return pattern
    } finally {
        if handle
            DllCall("icu\udat_close", "Ptr", handle, "CDecl")
    }
}

ts_runtime_intlDateSkeleton(options, fields, defaults, cycle, &style) {
    static widths := Map("narrow", 5, "long", 4, "short", 3, "2-digit", 2, "numeric", 1)
    static timeZoneNames := Map("short", "z", "long", "zzzz", "shortOffset", "O", "longOffset", "OOOO",
        "shortGeneric", "v", "longGeneric", "vvvv")
    static cycles := Map("h11", "K", "h12", "h", "h23", "H", "h24", "k")
    static styles := Map("full", 0, "long", 1, "medium", 2, "short", 3)
    undefined := ts_runtime_undefined()
    components := ts_runtime_RecordMap()
    skeleton := ""
    style := false
    symbols := ["E", "G", "y", "M", "d", "B", cycles[cycle], "m", "s"]
    for index, key in ["weekday", "era", "year", "month", "day", "dayPeriod", "hour", "minute", "second"] {
        symbol := symbols[index]
        value := ts_runtime_intlOption(options, key, undefined)
        if value == undefined
            continue
        value := ts_runtime_stringCoerce(value)
        text := key == "weekday" || key == "era" || key == "dayPeriod"
        if ts_runtime_stringHasNul(&value) || !widths.Has(value) || key != "month" && text != (widths[value] > 2)
            throw ts_runtime_RangeError("Invalid Intl " . key)
        Loop widths[value]
            skeleton .= symbol
        components.SetData(key, value)
    }
    fraction := ts_runtime_intlOption(options, "fractionalSecondDigits", undefined)
    if fraction != undefined {
        fraction := ts_runtime_intlNumberDigits(fraction, "fractionalSecondDigits", 1, 1, 3)
        Loop fraction
            skeleton .= "S"
        components.SetData("fractionalSecondDigits", Float(fraction))
    }
    zoneName := ts_runtime_intlOption(options, "timeZoneName", undefined)
    if zoneName != undefined {
        zoneName := ts_runtime_stringCoerce(zoneName)
        if !timeZoneNames.Has(zoneName)
            throw ts_runtime_RangeError("Invalid timeZoneName")
    }
    ts_runtime_intlChoice(options, "formatMatcher", "best fit", Map("basic", true, "best fit", true))
    date := ts_runtime_intlOption(options, "dateStyle", undefined)
    if date != undefined {
        date := ts_runtime_stringCoerce(date)
        if !styles.Has(date)
            throw ts_runtime_RangeError("Invalid date style")
    }
    time := ts_runtime_intlOption(options, "timeStyle", undefined)
    if time != undefined {
        time := ts_runtime_stringCoerce(time)
        if !styles.Has(time)
            throw ts_runtime_RangeError("Invalid time style")
    }
    if date != undefined || time != undefined {
        if skeleton != "" || zoneName != undefined
            throw TypeError("Styles and date components cannot be combined")
        if date != undefined {
            components.SetData("dateStyle", date)
            skeleton := ["yMMMMEEEEd", "yMMMMd", "yMMMd", "yMd"][styles[date] + 1]
        }
        if time != undefined {
            components.SetData("timeStyle", time)
            skeleton .= cycles[cycle] . ["mszzzz", "msz", "ms", "m"][styles[time] + 1]
        }
        style := [date == undefined ? -1 : styles[date], time == undefined ? -1 : styles[time], skeleton]
    } else {
        hasDate := components.HasOwnKey("weekday") || components.HasOwnKey("year") ||
            components.HasOwnKey("month") || components.HasOwnKey("day")
        hasTime := components.HasOwnKey("hour") || components.HasOwnKey("minute") || components.HasOwnKey("second")
            || components.HasOwnKey("fractionalSecondDigits") || components.HasOwnKey("dayPeriod")
        if defaults != "time" && !hasDate && (!hasTime || defaults == "date") {
            skeleton .= "yMd"
            for key in ["year", "month", "day"]
                components.SetData(key, "numeric")
        }
        if (defaults == "all" || defaults == "time") && !hasTime && (!hasDate || defaults == "time") {
            skeleton .= cycles[cycle] . "ms"
            for key in ["hour", "minute", "second"]
                components.SetData(key, "numeric")
        }
    }
    if time != undefined || components.HasOwnKey("hour") {
        fields.SetData("hourCycle", cycle)
        fields.SetData("hour12", cycle == "h11" || cycle == "h12")
    }
    for key in components.Order
        fields.SetData(key, components[key])
    if zoneName != undefined {
        fields.SetData("timeZoneName", zoneName)
        skeleton .= timeZoneNames[zoneName]
    }
    return skeleton
}

ts_runtime_intlDatePattern(locale, skeleton) {
    status := 0
    generator := DllCall("icu\udatpg_open", "AStr", locale, "Int*", &status, "CDecl Ptr")
    try {
        ts_runtime_intlCheck(status, "open a date pattern generator")
        output := Buffer(512)
        size := DllCall("icu\udatpg_getBestPattern", "Ptr", generator, "WStr", skeleton, "Int", StrLen(skeleton),
            "Ptr", output, "Int", 256, "Int*", &status, "CDecl Int")
        ts_runtime_intlCheck(status, "resolve a date pattern")
        return StrGet(output, size, "UTF-16")
    } finally {
        if generator
            DllCall("icu\udatpg_close", "Ptr", generator, "CDecl")
    }
}

ts_runtime_intlDateField(field) {
    static fields := Map(0, "era", 1, "year", 2, "month", 3, "day", 4, "hour", 5, "hour",
        6, "minute", 7, "second", 8, "fractionalSecond", 9, "weekday", 14, "dayPeriod",
        15, "hour", 16, "hour", 17, "timeZoneName", 20, "year", 23, "timeZoneName", 24, "timeZoneName",
        25, "weekday", 26, "month", 29, "timeZoneName", 30, "yearName", 31, "timeZoneName",
        32, "timeZoneName", 33, "timeZoneName", 34, "relatedYear", 35, "dayPeriod", 36, "dayPeriod")
    return fields.Get(field, "literal")
}

ts_runtime_intlDateRangeParts(text, first, last) {
    startText := ""
    endText := ""
    for part in first
        startText .= part["value"]
    for part in last
        endText .= part["value"]
    if text == startText && startText == endText {
        ts_runtime_intlMarkDateParts(first, "shared")
        return first
    }
    start := InStr(text, startText, true)
    finish := InStr(text, endText, true, -1)
    if start && finish >= start + StrLen(startText) {
        parts := []
        ts_runtime_intlRangeLiteral(parts, text, 1, start)
        ts_runtime_intlMarkDateParts(first, "startRange")
        parts.Push(first*)
        ts_runtime_intlRangeLiteral(parts, text, start + StrLen(startText), finish)
        ts_runtime_intlMarkDateParts(last, "endRange")
        parts.Push(last*)
        ts_runtime_intlRangeLiteral(parts, text, finish + StrLen(endText), StrLen(text) + 1)
        return parts
    }
    return ts_runtime_intlCompressedDateParts(text, first, last)
}

ts_runtime_intlMarkDateParts(parts, source) {
    for part in parts
        part.SetData("source", source)
}

ts_runtime_intlRangeLiteral(parts, text, start, finish) {
    if finish > start
        parts.Push(ts_runtime_RecordMap("type", "literal", "value", SubStr(text, start, finish - start),
            "source", "shared"))
}

ts_runtime_intlCompressedDateParts(text, first, last) {
    parts := []
    spans := Map()
    shared := Map()
    for part in first {
        if part["type"] != "literal"
            shared[part["type"]] := part["value"]
    }
    for part in last {
        if part["type"] != "literal" && shared.Get(part["type"], "") != part["value"] && shared.Has(part["type"])
            shared.Delete(part["type"])
    }
    for source, endpoint in Map("startRange", first, "endRange", last) {
        for part in endpoint {
            kind := part["type"]
            if kind == "literal"
                continue
            value := part["value"]
            index := InStr(text, value, true, source == "startRange" ? 1 : -1)
            if !index
                continue
            prior := spans.Get(index, false)
            label := shared.Has(kind) && prior ? "shared" : source
            if !prior || StrLen(value) >= StrLen(prior["value"])
                spans[index] := ts_runtime_RecordMap("type", kind, "value", value, "source", label)
        }
    }
    cursor := 1
    Loop StrLen(text) {
        index := A_Index
        if index < cursor || !spans.Has(index)
            continue
        part := spans[index]
        if index > cursor && parts.Length && parts[-1]["source"] == part["source"]
            parts.Push(ts_runtime_RecordMap("type", "literal", "value", SubStr(text, cursor, index - cursor),
                "source", part["source"]))
        else
            ts_runtime_intlRangeLiteral(parts, text, cursor, index)
        parts.Push(part)
        cursor := index + StrLen(part["value"])
    }
    ts_runtime_intlRangeLiteral(parts, text, cursor, StrLen(text) + 1)
    return parts
}`
