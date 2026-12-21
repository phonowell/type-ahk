export const dateRuntime = String.raw`class ts_runtime_Date {
    ts_runtime_intrinsicPrototype() => ts_runtime_dateIntrinsic()["prototype"]
    ts_runtime_symbol_toPrimitive(hint) => ts_runtime_dateToPrimitive(this, hint)

    __New(values*) {
        if !values.Length
            this.Time := ts_runtime_dateNow()
        else if values.Length == 1 {
            value := values[1]
            if value is ts_runtime_Date {
                this.Time := value.Time
                return
            }
            primitive := ts_runtime_toPrimitive(value)
            this.Time := Type(primitive) == "String" ? ts_runtime_dateParse(primitive)
                : ts_runtime_dateClip(ts_runtime_dateNumber(primitive))
        } else
            this.Time := ts_runtime_dateClip(ts_runtime_dateLocalToUTC(ts_runtime_datePartsTime(values)))
    }

    GetTime(*) => this.Time
    SetTime(value := unset, *) => this.Time := ts_runtime_dateClip(ts_runtime_dateNumber(value ?? ts_runtime_undefined()))

    SetYear(value := unset, *) {
        year := ts_runtime_dateNumber(value ?? ts_runtime_undefined())
        if ts_runtime_numberIsFinite(year) {
            year := year < 0 ? Ceil(year) : Floor(year)
            if year >= 0 && year < 100
                year += 1900
        }
        return this.SetFields(1, 1, true, year)
    }

    ToISOString(*) {
        if !ts_runtime_numberIsFinite(this.Time)
            throw ts_runtime_RangeError("Invalid time value")
        parts := ts_runtime_dateFields(this.Time)
        year := parts[1]
        yearText := year >= 0 && year <= 9999 ? Format("{:04}", year)
            : (year < 0 ? "-" : "+") . Format("{:06}", Abs(year))
        return yearText . Format("-{:02}-{:02}T{:02}:{:02}:{:02}.{:03}Z", parts[2], parts[3],
            parts[4], parts[5], parts[6], parts[7])
    }

    ToJSON(*) => ts_runtime_numberIsFinite(this.Time) ? this.ToISOString() : ts_runtime_null()

    DateField(field, useLocalTime, *) {
        if !ts_runtime_numberIsFinite(this.Time)
            return this.Time
        time := useLocalTime ? ts_runtime_dateUTCToLocal(this.Time) : this.Time
        if field == 0
            return Float((this.Time - time) / 60000)
        if !ts_runtime_numberIsFinite(time)
            return time
        parts := ts_runtime_dateFields(time)
        return Float(field == 2 ? parts[2] - 1 : parts[field])
    }

    SetFields(field, count, useLocalTime, values*) {
        time := this.Time
        invalid := !ts_runtime_numberIsFinite(time)
        changes := []
        finite := true
        Loop Max(1, Min(count, values.Length)) {
            number := ts_runtime_dateNumber(values.Has(A_Index) ? values[A_Index] : ts_runtime_undefined())
            finite := finite && ts_runtime_numberIsFinite(number)
            changes.Push(number)
        }
        if invalid && field != 1
            return ts_runtime_numberConstant("nan")
        if finite && ts_runtime_numberIsFinite(time)
            time := useLocalTime ? ts_runtime_dateUTCToLocal(time) : time
        else if finite && field == 1
            time := 0.0
        else
            time := ts_runtime_numberConstant("nan")
        if ts_runtime_numberIsFinite(time) {
            parts := ts_runtime_dateFields(time)
            parts[2] -= 1
            for index, changed in changes
                parts[field + index - 1] := changed
            time := ts_runtime_datePartsTime(parts, false)
            if useLocalTime
                time := ts_runtime_dateLocalToUTC(time)
        }
        this.Time := ts_runtime_dateClip(time)
        return this.Time
    }

    FormatDate(method, *) {
        if !ts_runtime_numberIsFinite(this.Time)
            return "Invalid Date"
        useLocalTime := method != "toUTCString"
        time := useLocalTime ? ts_runtime_dateUTCToLocal(this.Time) : this.Time
        if !ts_runtime_numberIsFinite(time)
            return "Invalid Date"
        static weekdays := ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
        static months := ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
        parts := ts_runtime_dateFields(time)
        day := weekdays[parts[8] + 1]
        month := months[parts[2]]
        year := (parts[1] < 0 ? "-" : "") . Format("{:04}", Abs(parts[1]))
        clock := Format("{:02}:{:02}:{:02}", parts[4], parts[5], parts[6])
        if !useLocalTime
            return day . ", " . Format("{:02}", parts[3]) . " " . month . " " . year . " " . clock . " GMT"
        offset := Round((time - this.Time) / 60000)
        suffix := " GMT" . (offset < 0 ? "-" : "+") . Format("{:02}{:02}", Abs(offset) // 60, Mod(Abs(offset), 60))
        calendar := day . " " . month . " " . Format("{:02}", parts[3]) . " " . year
        switch method {
        case "toDateString": return calendar
        case "toTimeString": return clock . suffix
        default: return calendar . " " . clock . suffix
        }
    }

    ts_runtime_valueOfMember() => this.Time
}

ts_runtime_dateNow(*) {
    fileTime := Buffer(8)
    DllCall("GetSystemTimeAsFileTime", "Ptr", fileTime)
    return Float((NumGet(fileTime, 0, "Int64") - 116444736000000000) // 10000)
}

ts_runtime_dateUTC(values*) {
    return ts_runtime_dateClip(ts_runtime_datePartsTime(values))
}

ts_runtime_dateNumber(value) {
    number := ts_runtime_toNumeric(value)
    if Type(number) != "Float"
        throw TypeError("Cannot convert BigInt to Date components")
    return number
}

ts_runtime_dateClip(time) {
    if !ts_runtime_numberIsFinite(time) || Abs(time) > 8640000000000000
        return ts_runtime_numberConstant("nan")
    return time == 0 ? Float(0) : Float(time < 0 ? Ceil(time) : Floor(time))
}

ts_runtime_datePartsTime(values, legacyYear := true) {
    defaults := [ts_runtime_undefined(), Float(0), Float(1), Float(0), Float(0), Float(0), Float(0)]
    parts := []
    finite := true
    for index, defaultValue in defaults {
        number := ts_runtime_dateNumber(values.Has(index) ? values[index] : defaultValue)
        finite := finite && ts_runtime_numberIsFinite(number)
        parts.Push(finite && Abs(number) < 4503599627370496 ? (number < 0 ? Ceil(number) : Floor(number)) : number)
    }
    if !finite
        return ts_runtime_numberConstant("nan")
    year := parts[1]
    if legacyYear && year >= 0 && year < 100
        year += 1900
    month := parts[2]
    year += Floor(Float(month) / 12)
    month -= Floor(Float(month) / 12) * 12
    if Abs(year) > 300000 || month < 0 || month > 11
        return ts_runtime_numberConstant("nan")
    day := ts_runtime_dateDaysBeforeYear(year) + ts_runtime_dateMonthOffset(year, month + 1) + Float(parts[3]) - 1
    return day * 86400000 + Float(parts[4]) * 3600000 + Float(parts[5]) * 60000 + Float(parts[6]) * 1000 + parts[7]
}

ts_runtime_dateDaysBeforeYear(year) {
    return 365 * (year - 1970) + Floor((year - 1969) / 4)
        - Floor((year - 1901) / 100) + Floor((year - 1601) / 400)
}

ts_runtime_dateMonthOffset(year, month) {
    static offsets := [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]
    leap := Mod(year, 4) == 0 && (Mod(year, 100) != 0 || Mod(year, 400) == 0)
    return offsets[Integer(month)] + (month > 2 && leap)
}

ts_runtime_dateFields(time) {
    days := Floor(time / 86400000)
    year := Floor(days / 365.2425) + 1970
    while ts_runtime_dateDaysBeforeYear(year) > days
        year -= 1
    while ts_runtime_dateDaysBeforeYear(year + 1) <= days
        year += 1
    remaining := days - ts_runtime_dateDaysBeforeYear(year)
    month := 1
    while month < 12 && ts_runtime_dateMonthOffset(year, month + 1) <= remaining
        month += 1
    day := remaining - ts_runtime_dateMonthOffset(year, month) + 1
    clock := Integer(time) - days * 86400000
    weekday := Mod(days + 4, 7)
    if weekday < 0
        weekday += 7
    return [year, month, day, clock // 3600000, Mod(clock // 60000, 60),
        Mod(clock // 1000, 60), Mod(clock, 1000), weekday]
}

ts_runtime_dateParse(input := unset, *) {
    text := IsSet(input) ? ts_runtime_stringCoerce(input) : "undefined"
    invalid := ts_runtime_numberConstant("nan")
    ; Parse the two calendar strings emitted by Date alongside ISO dates.
    static months := Map("Jan", 1, "Feb", 2, "Mar", 3, "Apr", 4, "May", 5, "Jun", 6,
        "Jul", 7, "Aug", 8, "Sep", 9, "Oct", 10, "Nov", 11, "Dec", 12)
    if RegExMatch(text, "\A(?:Sun|Mon|Tue|Wed|Thu|Fri|Sat)(?:, (\d{2}) ([A-Z][a-z]{2})| ([A-Z][a-z]{2}) (\d{2})) "
        . "(-?\d{4,6}) (\d{2}:\d{2}:\d{2}) GMT([+-]\d{4})?\z", &calendar) {
        monthName := calendar[2] == "" ? calendar[3] : calendar[2]
        if !months.Has(monthName)
            return invalid
        yearText := calendar[5]
        if StrLen(yearText) > 4
            yearText := Format("{:+07}", Integer(yearText))
        text := yearText . "-" . Format("{:02}", months[monthName]) . "-" . calendar[1] . calendar[4]
            . "T" . calendar[6] . (calendar[7] == "" ? "Z" : calendar[7])
    }
    pattern := "\A(\d{4}|[+-]\d{6})(?:-(\d{2})(?:-(\d{2}))?)?"
        . "(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{3}))?)?(Z|[+-]\d{2}:?\d{2})?)?\z"
    if !RegExMatch(text, pattern, &part) || part[1] == "-000000"
        return invalid
    year := Integer(part[1])
    month := part[2] == "" ? 1 : Integer(part[2])
    day := part[3] == "" ? 1 : Integer(part[3])
    hour := part[4] == "" ? 0 : Integer(part[4])
    minute := part[5] == "" ? 0 : Integer(part[5])
    second := part[6] == "" ? 0 : Integer(part[6])
    millis := part[7] == "" ? 0 : Integer(part[7])
    if month < 1 || month > 12 || day < 1 || day > 31 || hour > 24 || minute > 59 || second > 59
        return invalid
    if hour == 24 && (minute || second || millis)
        return invalid
    time := Float((ts_runtime_dateDaysBeforeYear(year) + ts_runtime_dateMonthOffset(year, month) + day - 1) * 86400000
        + hour * 3600000 + minute * 60000 + second * 1000 + millis)
    zone := part[8]
    if zone == ""
        return ts_runtime_dateClip(part[4] == "" ? time : ts_runtime_dateLocalToUTC(time))
    if zone != "Z" {
        digits := StrReplace(SubStr(zone, 2), ":")
        hours := Integer(SubStr(digits, 1, 2))
        minutes := Integer(SubStr(digits, 3, 2))
        if hours > 23 || minutes > 59
            return invalid
        offset := (hours * 60 + minutes) * 60000
        time += SubStr(zone, 1, 1) == "-" ? offset : -offset
    }
    return ts_runtime_dateClip(time)
}

ts_runtime_dateLocalToUTC(time) => ts_runtime_dateConvertZone(time, false)

ts_runtime_dateUTCToLocal(time) => ts_runtime_dateConvertZone(time, true)

ts_runtime_dateConvertZone(time, toLocal) {
    if !ts_runtime_numberIsFinite(time) || Abs(time) > 8640000086400000
        return ts_runtime_numberConstant("nan")
    parts := ts_runtime_dateFields(time)
    year := parts[1]
    ; Windows timezone conversion accepts SYSTEMTIME years from 1601.
    representative := year < 1601 || year > 9999 ? 2000 + Mod(Mod(year - 2000, 400) + 400, 400) : year
    source := Buffer(16, 0)
    target := Buffer(16, 0)
    NumPut("UShort", representative, "UShort", parts[2], "UShort", 0, "UShort", parts[3],
        "UShort", parts[4], "UShort", parts[5], "UShort", parts[6], "UShort", parts[7], source)
    convert := toLocal ? "SystemTimeToTzSpecificLocalTimeEx" : "TzSpecificLocalTimeToSystemTimeEx"
    if !DllCall(convert, "Ptr", 0, "Ptr", source, "Ptr", target, "Int")
        return ts_runtime_numberConstant("nan")
    sourceFile := Buffer(8)
    targetFile := Buffer(8)
    if !DllCall("SystemTimeToFileTime", "Ptr", source, "Ptr", sourceFile, "Int")
        || !DllCall("SystemTimeToFileTime", "Ptr", target, "Ptr", targetFile, "Int")
        return ts_runtime_numberConstant("nan")
    return time + (NumGet(targetFile, 0, "Int64") - NumGet(sourceFile, 0, "Int64")) // 10000
}`
