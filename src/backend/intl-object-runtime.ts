import { intlConstructors } from '../intl-intrinsics.js'

const formatMethods = { formatToParts: 1, formatRange: 2, formatRangeToParts: 2, resolvedOptions: 0 }
const members: Record<keyof typeof intlConstructors, {
  methods: Record<string, number>
  bound?: Record<string, number>
  properties?: string[]
}> = {
  Locale: {
    methods: { toString: 0, maximize: 0, minimize: 0 },
    properties: ['language', 'script', 'region', 'baseName', 'variants', 'calendar', 'collation',
      'hourCycle', 'caseFirst', 'numeric', 'numberingSystem'],
  },
  Segmenter: { methods: { segment: 1, resolvedOptions: 0 } },
  ListFormat: { methods: { format: 1, formatToParts: 1, resolvedOptions: 0 } },
  DurationFormat: { methods: { resolvedOptions: 0 } },
  NumberFormat: { methods: formatMethods, bound: { format: 1 } },
  DateTimeFormat: { methods: formatMethods, bound: { format: 1 } },
  DisplayNames: { methods: { of: 1, resolvedOptions: 0 } },
  Collator: { methods: { resolvedOptions: 0 }, bound: { compare: 2 } },
  PluralRules: { methods: { select: 1, selectRange: 2, resolvedOptions: 0 } },
  RelativeTimeFormat: { methods: { format: 2, formatToParts: 2, resolvedOptions: 0 } },
}

function methodEntries(label: string, entries: Record<string, number>, keys?: ReadonlySet<string>) {
  return Object.entries(entries).filter(([key]) => !keys || keys.has(key)).map(([key, arity]) => {
    const name = key[0]!.toUpperCase() + key.slice(1)
    return `"${key}", [ts_runtime_Intl${label}_${name}, ${arity}]`
  }).join(', ')
}

export function intlObject(keys?: ReadonlySet<string>, select?: (family: string) => ReadonlySet<string> | undefined) {
  const supportedLocales = !keys || keys.has('supportedLocalesOf')
  const legacyReceivers = ['NumberFormat', 'DateTimeFormat'].filter(label => !keys || keys.has(label))
    .map(label => 'native == ts_runtime_Intl' + label).join(' || ')
  const registrations = Object.entries(members).filter(([label]) => !keys || keys.has(label)).map(([label, spec]) => {
    const local = select ? select('Intl.' + label) : keys
    const methods = methodEntries(label, spec.methods, local)
    const bound = methodEntries(label, spec.bound ?? {}, local)
    const properties = (spec.properties ?? []).filter(key => !local || local.has(key)).map(key =>
      `"${key}", ts_runtime_Intl${label}_${key[0]!.toUpperCase() + key.slice(1)}`).join(', ')
    const supported = !supportedLocales || label === 'Locale' ? 'false' : `ts_runtime_intl${label}SupportedLocales`
    const callable = ['NumberFormat', 'DateTimeFormat', 'Collator'].includes(label)
    return `    ts_runtime_installIntlConstructor(namespace, "${label}", ts_runtime_Intl${label}, ${supported},
        ${callable}, Map(${methods}), Map(${properties}), Map(${bound}))`
  }).join('\n')

  return `ts_runtime_intlObject() {
    static namespace := ts_runtime_newIntlObject()
    return namespace
}

ts_runtime_newIntlObject() {
    namespace := ts_runtime_RecordMap()
${registrations}
${!keys || keys.has('getCanonicalLocales') ? `    ts_runtime_intrinsicProperty(namespace, "getCanonicalLocales",
        ts_runtime_IntrinsicFunction("getCanonicalLocales", 1.0, ts_runtime_intlGetCanonicalLocales), true, true)` : ''}
${!keys || keys.has('supportedValuesOf') ? `    ts_runtime_intrinsicProperty(namespace, "supportedValuesOf",
        ts_runtime_IntrinsicFunction("supportedValuesOf", 1.0, ts_runtime_intlSupportedValues), true, true)` : ''}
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
    ts_runtime_intrinsicProperty(namespace, label, constructor)
    ts_runtime_intrinsicProperty(constructor, "prototype", prototype, false, false)
    ts_runtime_intrinsicProperty(prototype, "constructor", constructor)
    ts_runtime_intrinsicProperty(prototype, ts_runtime_wellKnownSymbol("toStringTag"), "Intl." . label, false, true)
${supportedLocales ? `    if supported
        ts_runtime_intrinsicProperty(constructor, "supportedLocalesOf",
            ts_runtime_IntrinsicFunction("supportedLocalesOf", 1.0, supported), true, true)` : ''}
    for key, method in methods {
        invoke := ts_runtime_invokeIntl.Bind(native, prototype, key, method[1])
        ts_runtime_intrinsicProperty(prototype, key, ts_runtime_IntrinsicFunction(key, Float(method[2]), invoke, false, true))
    }
    for key, member in properties
        ts_runtime_installIntlGetter(prototype, key, ts_runtime_getIntlProperty.Bind(native, member))
    for key, method in bound
        ts_runtime_installIntlGetter(prototype, key, ts_runtime_getIntlBoundMethod.Bind(native, prototype, key, method[1], Float(method[2])))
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
    if (${legacyReceivers || 'false'})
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

ts_runtime_invokeIntl(native, prototype, key, member, receiver, args*) {
    if key == "resolvedOptions"
        receiver := ts_runtime_unwrapIntlReceiver(native, prototype, receiver)
    instance := ts_runtime_intlReceiver(native, receiver)
    result := member(instance, args*)
    return ${!keys || keys.has('Locale') ? 'result is ts_runtime_IntlLocale ? ts_runtime_IntlInstance(result, prototype) : ' : ''}result
}

ts_runtime_getIntlProperty(native, member, receiver, *) {
    instance := ts_runtime_intlReceiver(native, receiver)
    return member(instance)
}

ts_runtime_getIntlBoundMethod(native, prototype, key, member, arity, receiver, *) {
    if key == "format"
        receiver := ts_runtime_unwrapIntlReceiver(native, prototype, receiver)
    instance := ts_runtime_intlReceiver(native, receiver)
    if !receiver.BoundMethods.Has(key)
        receiver.BoundMethods[key] := ts_runtime_IntrinsicFunction("", arity, member.Bind(instance))
    return receiver.BoundMethods[key]
}`
}

export const intlObjectRuntime = intlObject()
