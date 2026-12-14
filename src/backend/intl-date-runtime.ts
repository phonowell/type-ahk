export const intlDateFormatRuntime = String.raw`class ts_runtime_IntlDateTimeFormat {
    __New(locales := unset, options := unset, defaults := "date", extra*) {
        requested := ts_runtime_intlLocaleList(locales ?? ts_runtime_undefined())
        settings := ts_runtime_intlOptions(options?)
        ts_runtime_intlLocaleMatcher(settings)
        this.LocaleId := ts_runtime_intlResolveList(requested, ts_runtime_intlAvailable("udat"))
        this.TimeZone := ts_runtime_intlTimeZone(ts_runtime_intlOption(settings, "timeZone", ts_runtime_undefined()))
        this.Options := ts_runtime_RecordMap("locale", ts_runtime_intlLanguageTag(this.LocaleId), "timeZone", this.TimeZone)
        this.Skeleton := ts_runtime_intlDateSkeleton(settings, this.Options, defaults)
        pattern := ts_runtime_intlDatePattern(this.LocaleId, this.Skeleton)
        status := 0
        this.Handle := DllCall("icu\udat_open", "Int", -2, "Int", -2, "AStr", this.LocaleId,
            "WStr", this.TimeZone, "Int", -1, "WStr", pattern, "Int", StrLen(pattern), "Int*", &status, "CDecl Ptr")
        ts_runtime_intlCheck(status, "open a date formatter")
    }

    __Delete() {
        if this.HasOwnProp("Handle") && this.Handle
            DllCall("icu\udat_close", "Ptr", this.Handle, "CDecl")
        if this.HasOwnProp("Interval") && this.Interval
            DllCall("icu\udtitvfmt_close", "Ptr", this.Interval, "CDecl")
    }

    ResolvedOptions(*) => this.Options.Clone()
    Format(value := unset, extra*) => this.Read(ts_runtime_intlDateTime(value?), 0)

    FormatToParts(value := unset, extra*) {
        return this.Parts(ts_runtime_intlDateTime(value?))
    }

    FormatRange(first, last, extra*) {
        start := ts_runtime_intlDateTime(first, true)
        finish := ts_runtime_intlDateTime(last, true)
        return this.RangeText(start, finish)
    }

    FormatRangeToParts(first, last, extra*) {
        start := ts_runtime_intlDateTime(first, true)
        finish := ts_runtime_intlDateTime(last, true)
        text := this.RangeText(start, finish)
        return ts_runtime_intlDateRangeParts(text, this.Parts(start), this.Parts(finish))
    }

    Read(time, fields) {
        status := 0
        capacity := 128
        Loop {
            output := Buffer(capacity * 2)
            size := DllCall("icu\udat_formatForFields", "Ptr", this.Handle, "Double", time, "Ptr", output,
                "Int", capacity, "Ptr", fields, "Int*", &status, "CDecl Int")
            if status != 15 {
                ts_runtime_intlCheck(status, "format a date")
                return size ? StrGet(output, size, "UTF-16") : ""
            }
            capacity := size + 1
            status := 0
        }
    }

    Parts(time) {
        status := 0
        fields := DllCall("icu\ufieldpositer_open", "Int*", &status, "CDecl Ptr")
        try {
            ts_runtime_intlCheck(status, "open a date field iterator")
            text := this.Read(time, fields)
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

    RangeText(first, last) {
        if !this.HasOwnProp("Interval") {
            status := 0
            this.Interval := DllCall("icu\udtitvfmt_open", "AStr", this.LocaleId, "WStr", this.Skeleton, "Int", -1,
                "WStr", this.TimeZone, "Int", -1, "Int*", &status, "CDecl Ptr")
            ts_runtime_intlCheck(status, "open a date interval formatter")
        }
        status := 0
        capacity := 128
        Loop {
            output := Buffer(capacity * 2)
            size := DllCall("icu\udtitvfmt_format", "Ptr", this.Interval, "Double", first, "Double", last,
                "Ptr", output, "Int", capacity, "Ptr", 0, "Int*", &status, "CDecl Int")
            if status != 15 {
                ts_runtime_intlCheck(status, "format a date interval")
                return size ? StrGet(output, size, "UTF-16") : ""
            }
            capacity := size + 1
            status := 0
        }
    }
}

ts_runtime_intlDateTimeFormatSupportedLocales(locales := unset, options := unset, extra*) {
    return ts_runtime_intlSupported(locales ?? ts_runtime_undefined(), ts_runtime_intlAvailable("udat"), options?)
}

ts_runtime_intlDateString(defaults, value, locales := unset, options := unset, extra*) {
    if !ts_runtime_numberIsFinite(value.Time)
        return "Invalid Date"
    return ts_runtime_IntlDateTimeFormat(locales?, options?, defaults).Format(value)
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
        system := 0
        size := DllCall("icu\ucal_getCanonicalTimeZoneID", "WStr", zone, "Int", StrLen(zone),
            "Ptr", output, "Int", 128, "Char*", &system, "Int*", &status, "CDecl Int")
        if !system
            throw ts_runtime_RangeError("Invalid time zone")
    }
    ts_runtime_intlCheck(status, "resolve a time zone")
    zone := StrGet(output, size, "UTF-16")
    return zone == "Etc/UTC" || zone == "Etc/GMT" ? "UTC" : zone
}

ts_runtime_intlDateSkeleton(options, fields, defaults) {
    static widths := Map("narrow", 5, "long", 4, "short", 3, "2-digit", 2, "numeric", 1)
    static timeZoneNames := Map("short", "z", "long", "zzzz", "shortOffset", "O", "longOffset", "OOOO",
        "shortGeneric", "v", "longGeneric", "vvvv")
    undefined := ts_runtime_undefined()
    skeleton := ""
    hasComponent := false
    for key, symbol in Map("weekday", "E", "era", "G", "year", "y", "month", "M", "day", "d",
        "hour", "j", "minute", "m", "second", "s", "dayPeriod", "B") {
        value := ts_runtime_intlOption(options, key, undefined)
        if value == undefined
            continue
        if !widths.Has(value)
            throw ts_runtime_RangeError("Invalid Intl " . key)
        if key == "hour" {
            hour12 := ts_runtime_intlOption(options, "hour12", undefined)
            cycle := ts_runtime_intlOption(options, "hourCycle", undefined)
            cycles := Map("h11", "K", "h12", "h", "h23", "H", "h24", "k")
            if hour12 != undefined
                symbol := ts_runtime_truthy(hour12) ? "h" : "H"
            else if cycles.Has(cycle)
                symbol := cycles[cycle]
        }
        Loop widths[value]
            skeleton .= symbol
        fields.SetData(key, value)
        hasComponent := true
    }
    fraction := ts_runtime_intlOption(options, "fractionalSecondDigits", undefined)
    if fraction != undefined {
        if !IsNumber(fraction) || fraction < 1 || fraction > 3
            throw ts_runtime_RangeError("Invalid fractionalSecondDigits")
        Loop Floor(fraction)
            skeleton .= "S"
        fields.SetData("fractionalSecondDigits", Float(Floor(fraction)))
        hasComponent := true
    }
    zoneName := ts_runtime_intlOption(options, "timeZoneName", undefined)
    if !hasComponent {
        if defaults != "time" {
            skeleton .= "yMd"
            for key in ["year", "month", "day"]
                fields.SetData(key, "numeric")
        }
        if defaults != "date" {
            skeleton .= "jms"
            for key in ["hour", "minute", "second"]
                fields.SetData(key, "numeric")
        }
    }
    if zoneName != undefined {
        if !timeZoneNames.Has(zoneName)
            throw ts_runtime_RangeError("Invalid timeZoneName")
        fields.SetData("timeZoneName", zoneName)
        skeleton .= timeZoneNames[zoneName]
    }
    if ts_runtime_intlOption(options, "dateStyle", undefined) != undefined
        || ts_runtime_intlOption(options, "timeStyle", undefined) != undefined
        throw ts_runtime_RangeError("DateTimeFormat style options are unavailable")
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
    for index, part in spans {
        if index < cursor
            continue
        ts_runtime_intlRangeLiteral(parts, text, cursor, index)
        parts.Push(part)
        cursor := index + StrLen(part["value"])
    }
    ts_runtime_intlRangeLiteral(parts, text, cursor, StrLen(text) + 1)
    return parts
}`
