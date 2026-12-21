import { intlConstructors } from '../intl-intrinsics.js'

const members = {
  Locale: ['"toString", ["ToString", 0], "maximize", ["Maximize", 0], "minimize", ["Minimize", 0]', '"language", "Language", "script", "Script", "region", "Region", "baseName", "BaseName", "variants", "Variants", "calendar", "Calendar", "collation", "Collation", "hourCycle", "HourCycle", "caseFirst", "CaseFirst", "numeric", "Numeric", "numberingSystem", "NumberingSystem"'],
  Segmenter: ['"segment", ["Segment", 1], "resolvedOptions", ["ResolvedOptions", 0]'],
  ListFormat: ['"format", ["Format", 1], "formatToParts", ["FormatToParts", 1], "resolvedOptions", ["ResolvedOptions", 0]'],
  DurationFormat: ['"resolvedOptions", ["ResolvedOptions", 0]'],
  NumberFormat: ['"formatToParts", ["FormatToParts", 1], "formatRange", ["FormatRange", 2], "formatRangeToParts", ["FormatRangeToParts", 2], "resolvedOptions", ["ResolvedOptions", 0]', '', '"format", ["Format", 1]'],
  DateTimeFormat: ['"formatToParts", ["FormatToParts", 1], "formatRange", ["FormatRange", 2], "formatRangeToParts", ["FormatRangeToParts", 2], "resolvedOptions", ["ResolvedOptions", 0]', '', '"format", ["Format", 1]'],
  DisplayNames: ['"of", ["Of", 1], "resolvedOptions", ["ResolvedOptions", 0]'],
  Collator: ['"resolvedOptions", ["ResolvedOptions", 0]', '', '"compare", ["Compare", 2]'],
  PluralRules: ['"select", ["Select", 1], "selectRange", ["SelectRange", 2], "resolvedOptions", ["ResolvedOptions", 0]'],
  RelativeTimeFormat: ['"format", ["Format", 2], "formatToParts", ["FormatToParts", 2], "resolvedOptions", ["ResolvedOptions", 0]'],
} satisfies Record<keyof typeof intlConstructors, string[]>

const registrations = Object.entries(members).map(([label, [methods, properties = '', bound = '']]) => {
  const supported = label === 'Locale' ? 'false' : `ts_runtime_intl${label}SupportedLocales`
  const callable = ['NumberFormat', 'DateTimeFormat', 'Collator'].includes(label)
  return `    ts_runtime_installIntlConstructor(namespace, "${label}", ts_runtime_Intl${label}, ${supported},
        ${callable}, Map(${methods}), Map(${properties}), Map(${bound}))`
}).join('\n')

export const intlObjectRuntime = `ts_runtime_intlObject() {
    static namespace := ts_runtime_newIntlObject()
    return namespace
}

ts_runtime_newIntlObject() {
    namespace := ts_runtime_RecordMap()
${registrations}
    ts_runtime_intrinsicProperty(namespace, "getCanonicalLocales",
        ts_runtime_IntrinsicFunction("getCanonicalLocales", 1.0, ts_runtime_intlGetCanonicalLocales), true, true)
    ts_runtime_intrinsicProperty(namespace, "supportedValuesOf",
        ts_runtime_IntrinsicFunction("supportedValuesOf", 1.0, ts_runtime_intlSupportedValues), true, true)
    ts_runtime_intrinsicProperty(namespace, ts_runtime_wellKnownSymbol("toStringTag"), "Intl", false, true)
    return namespace
}

class ts_runtime_IntlInstance extends ts_runtime_RecordMap {
    __New(native, prototype) {
        super.__New()
        this.ts_runtime_intlNative := native
        this.PrototypeLink := prototype
        this.BoundMethods := Map()
    }
}

ts_runtime_installIntlConstructor(namespace, label, native, supported, callable, methods, properties, bound) {
    prototype := ts_runtime_RecordMap()
    construct := ts_runtime_constructIntl.Bind(native, prototype)
    legacy := label == "NumberFormat" || label == "DateTimeFormat"
    invoke := legacy ? ts_runtime_chainIntl.Bind(native, prototype) : callable ? construct : ts_runtime_intlRequiresNew
    constructor := ts_runtime_IntrinsicFunction(label, label == "DisplayNames" ? 2.0 : label == "Locale" ? 1.0 : 0.0,
        invoke, construct, legacy)
    ts_runtime_intrinsicProperty(namespace, label, constructor, true, true)
    ts_runtime_intrinsicProperty(constructor, "prototype", prototype, false, false)
    ts_runtime_intrinsicProperty(prototype, "constructor", constructor, true, true)
    ts_runtime_intrinsicProperty(prototype, ts_runtime_wellKnownSymbol("toStringTag"), "Intl." . label, false, true)
    if supported
        ts_runtime_intrinsicProperty(constructor, "supportedLocalesOf",
            ts_runtime_IntrinsicFunction("supportedLocalesOf", 1.0, supported), true, true)
    for key, method in methods {
        invoke := ts_runtime_invokeIntl.Bind(native, prototype, method[1])
        ts_runtime_intrinsicProperty(prototype, key, ts_runtime_IntrinsicFunction(key, Float(method[2]), invoke, false, true), true, true)
    }
    for key, member in properties
        ts_runtime_installIntlGetter(prototype, key, ts_runtime_getIntlProperty.Bind(native, member))
    for key, method in bound
        ts_runtime_installIntlGetter(prototype, key, ts_runtime_getIntlBoundMethod.Bind(native, prototype, method[1], Float(method[2])))
}

ts_runtime_installIntlGetter(prototype, key, operation) {
    getter := ts_runtime_IntrinsicFunction("get " . key, 0.0, operation, false, true)
    prototype.StoreDescriptor(key, Map("get", getter, "set", ts_runtime_undefined(), "enumerable", false, "configurable", true))
}

ts_runtime_constructIntl(native, prototype, args*) {
    return ts_runtime_IntlInstance(native.Call(args*), prototype)
}

ts_runtime_intlFallbackSymbol() {
    static symbol := ts_runtime_SymbolValue("IntlLegacyConstructedSymbol")
    return symbol
}

ts_runtime_chainIntl(native, prototype, receiver, args*) {
    instance := ts_runtime_constructIntl(native, prototype, args*)
    if !ts_runtime_objectIsPrototypeOf(prototype, receiver)
        return instance
    ts_runtime_defineOwnDescriptor(receiver, ts_runtime_intlFallbackSymbol(), ts_runtime_dataDescriptor(instance, false, false, false))
    return receiver
}

ts_runtime_unwrapIntlReceiver(native, prototype, receiver) {
    if receiver is ts_runtime_IntlInstance && receiver.ts_runtime_intlNative is native
        return receiver
    if (native == ts_runtime_IntlNumberFormat || native == ts_runtime_IntlDateTimeFormat)
        && ts_runtime_objectIsPrototypeOf(prototype, receiver)
        return ts_runtime_dynamicRead(receiver, ts_runtime_intlFallbackSymbol())
    return receiver
}

ts_runtime_intlRequiresNew(*) {
    throw TypeError("Intl constructor requires new")
}

ts_runtime_intlReceiver(native, receiver) {
    if !(receiver is ts_runtime_IntlInstance) || !(receiver.ts_runtime_intlNative is native)
        throw TypeError("Incompatible Intl receiver")
    return receiver.ts_runtime_intlNative
}

ts_runtime_invokeIntl(native, prototype, member, receiver, args*) {
    if member == "ResolvedOptions"
        receiver := ts_runtime_unwrapIntlReceiver(native, prototype, receiver)
    instance := ts_runtime_intlReceiver(native, receiver)
    result := instance.%member%(args*)
    return result is ts_runtime_IntlLocale ? ts_runtime_IntlInstance(result, prototype) : result
}

ts_runtime_getIntlProperty(native, member, receiver, *) {
    instance := ts_runtime_intlReceiver(native, receiver)
    return instance.%member%
}

ts_runtime_getIntlBoundMethod(native, prototype, member, arity, receiver, *) {
    if member == "Format"
        receiver := ts_runtime_unwrapIntlReceiver(native, prototype, receiver)
    instance := ts_runtime_intlReceiver(native, receiver)
    if !receiver.BoundMethods.Has(member)
        receiver.BoundMethods[member] := ts_runtime_IntrinsicFunction("", arity, ObjBindMethod(instance, member))
    return receiver.BoundMethods[member]
}`
