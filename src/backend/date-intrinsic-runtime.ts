const fields = ['FullYear', 'Month', 'Date', 'Hours', 'Minutes', 'Seconds', 'Milliseconds', 'Day']
const setterWidths = [3, 2, 1, 4, 3, 2, 1]
const dateMethods: [string, number, string][] = [
  ['toString', 0, 'ts_runtime_dateMethod.Bind("FormatDate", "toString")'],
  ['toDateString', 0, 'ts_runtime_dateMethod.Bind("FormatDate", "toDateString")'],
  ['toTimeString', 0, 'ts_runtime_dateMethod.Bind("FormatDate", "toTimeString")'],
  ['toISOString', 0, 'ts_runtime_dateMethod.Bind("ToISOString")'],
  ['toUTCString', 0, 'ts_runtime_dateMethod.Bind("FormatDate", "toUTCString")'],
  ['getTime', 0, 'ts_runtime_dateMethod.Bind("GetTime")'],
  ['valueOf', 0, 'ts_runtime_dateMethod.Bind("GetTime")'],
  ['setTime', 1, 'ts_runtime_dateMethod.Bind("SetTime")'],
  ['getTimezoneOffset', 0, 'ts_runtime_dateMethod.Bind("DateField", 0, true)'],
  ['getYear', 0, 'ts_runtime_dateGetYear'],
  ['setYear', 1, 'ts_runtime_dateMethod.Bind("SetYear")'],
  ['toJSON', 1, 'ts_runtime_dateToJSON'],
  ['toLocaleString', 0, 'ts_runtime_dateLocale.Bind("all")'],
  ['toLocaleDateString', 0, 'ts_runtime_dateLocale.Bind("date")'],
  ['toLocaleTimeString', 0, 'ts_runtime_dateLocale.Bind("time")'],
]
for (const [index, field] of fields.entries()) {
  for (const local of [true, false]) {
    const label = local ? field : 'UTC' + field
    dateMethods.push(['get' + label, 0, `ts_runtime_dateMethod.Bind("DateField", ${index + 1}, ${local})`])
    const width = setterWidths[index]
    if (width !== undefined) {
      dateMethods.push(['set' + label, width, `ts_runtime_dateMethod.Bind("SetFields", ${index + 1}, ${width}, ${local})`])
    }
  }
}
const methodDefinitions = dateMethods.map(([key, length, method]) =>
  `    ts_runtime_intrinsicProperty(prototype, "${key}", ts_runtime_IntrinsicFunction("${key}", ${length}.0, ${method}, false, true), true, true)`,
).join('\n')

export const dateIntrinsicRuntime = `ts_runtime_dateIntrinsic() {
    static constructor := ts_runtime_newDateIntrinsic()
    return constructor
}

ts_runtime_newDateIntrinsic() {
    constructor := ts_runtime_IntrinsicFunction("Date", 7.0, ts_runtime_callDate, ts_runtime_Date)
    constructor.NativeClass := ts_runtime_Date
    prototype := ts_runtime_builtInPrototype("Date")
    ts_runtime_intrinsicProperty(constructor, "prototype", prototype, false, false)
    ts_runtime_intrinsicProperty(constructor, "now", ts_runtime_IntrinsicFunction("now", 0.0, ts_runtime_dateNow), true, true)
    ts_runtime_intrinsicProperty(constructor, "parse", ts_runtime_IntrinsicFunction("parse", 1.0, ts_runtime_dateParse), true, true)
    ts_runtime_intrinsicProperty(constructor, "UTC", ts_runtime_IntrinsicFunction("UTC", 7.0, ts_runtime_dateUTC), true, true)
    ts_runtime_intrinsicProperty(prototype, "constructor", constructor, true, true)
${methodDefinitions}
    ts_runtime_intrinsicProperty(prototype, "toGMTString", prototype["toUTCString"], true, true)
    toPrimitive := ts_runtime_IntrinsicFunction("[Symbol.toPrimitive]", 1.0, ts_runtime_dateToPrimitive, false, true)
    ts_runtime_intrinsicProperty(prototype, ts_runtime_wellKnownSymbol("toPrimitive"), toPrimitive, false, true)
    return constructor
}

ts_runtime_callDate(*) {
    return ts_runtime_Date().FormatDate("toString")
}

ts_runtime_requireDate(receiver) {
    if !(receiver is ts_runtime_Date)
        throw TypeError("Date method requires a Date receiver")
}

ts_runtime_dateMethod(method, args*) {
    // Bind captures the operation parameters before the receiver supplied by JavaScript.
    switch method {
        case "DateField": return ts_runtime_dateFieldMethod(args*)
        case "SetFields": return ts_runtime_dateSetFieldsMethod(args*)
        case "FormatDate": return ts_runtime_dateFormatMethod(args*)
        default:
            receiver := args[1]
            ts_runtime_requireDate(receiver)
            tail := args.Clone()
            tail.RemoveAt(1)
            return receiver.%method%(tail*)
    }
}

ts_runtime_dateFieldMethod(field, localTime, receiver, extra*) {
    ts_runtime_requireDate(receiver)
    return receiver.DateField(field, localTime)
}

ts_runtime_dateSetFieldsMethod(field, width, localTime, receiver, values*) {
    ts_runtime_requireDate(receiver)
    return receiver.SetFields(field, width, localTime, values*)
}

ts_runtime_dateFormatMethod(format, receiver, extra*) {
    ts_runtime_requireDate(receiver)
    return receiver.FormatDate(format)
}

ts_runtime_dateLocale(mode, receiver, values*) {
    ts_runtime_requireDate(receiver)
    return ts_runtime_intlDateString(mode, receiver, values*)
}

ts_runtime_dateGetYear(receiver, *) {
    ts_runtime_requireDate(receiver)
    return receiver.DateField(1, true) - 1900.0
}

ts_runtime_dateToJSON(receiver, *) {
    if ts_runtime_isNullish(receiver)
        throw TypeError("Date.prototype.toJSON requires a receiver")
    primitive := ts_runtime_toPrimitive(receiver, "number")
    if Type(primitive) == "Float" && !ts_runtime_numberIsFinite(primitive)
        return ts_runtime_null()
    return ts_runtime_dynamicInvoke(ts_runtime_dynamicRead(receiver, "toISOString"), receiver)
}

ts_runtime_dateToPrimitive(receiver, hint := unset, *) {
    if !ts_runtime_isObjectValue(receiver)
        throw TypeError("Date conversion requires an object")
    hint := hint ?? ts_runtime_undefined()
    if hint == "number"
        methods := ["valueOf", "toString"]
    else if hint == "string" || hint == "default"
        methods := ["toString", "valueOf"]
    else
        throw TypeError("Invalid primitive conversion hint")
    for key in methods {
        callback := ts_runtime_dynamicRead(receiver, key)
        if ts_runtime_typeOf(callback) == "function" {
            result := ts_runtime_dynamicInvoke(callback, receiver)
            if !ts_runtime_isObjectValue(result)
                return result
        }
    }
    throw TypeError("Cannot convert the object to a primitive")
}`
