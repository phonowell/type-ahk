export function internationalization(): string {
  const instant = new Date(2024, 0, 2, 2, 35, 6)
  const timeOptions = { hour: '2-digit', minute: '2-digit', second: '2-digit' } as const
  if (!new Intl.DateTimeFormat('en-US', timeOptions).format(instant).includes('02:35:06'))
    throw new Error('explicit hour width')
  if (instant.toLocaleDateString('en-US', timeOptions) === new Intl.DateTimeFormat('en-US', timeOptions).format(instant))
    throw new Error('missing default date')
  const locale = new Intl.Locale('zH-hAnt-tw')
  const changed = new Intl.Locale('en-u-ca-gregory', { region: 'GB', numeric: true, hourCycle: 'h23' })
  const expanded = new Intl.Locale('en').maximize()
  if (new Intl.Locale('aae-Latn-IT').minimize().baseName !== 'aae' ||
      new Intl.Locale('und-150').maximize().baseName !== 'en-Latn-150' ||
      new Intl.Locale('hy-arevmda').maximize().baseName !== 'hyw-Armn-AM' ||
      Intl.getCanonicalLocales('de-t-m0-names')[0] !== 'de-t-m0-prprname') throw new Error('locale aliases')
  let rejectsNul = false
  try { new Intl.Segmenter('en', { granularity: 'word\0' as any }) } catch (error) { rejectsNul = error instanceof RangeError }
  const order = new Intl.Collator('de-u-co-phonebk-kf-upper-kn').resolvedOptions()
  const identity = [order.numeric, order.caseFirst, order.collation, rejectsNul, Intl.getCanonicalLocales(['sh-Cyrl', 'ru-SU', 'en-t-iw', 'de-u-kf', 'de-t-m0-din-k0-qwertz']).join(','), changed.toString(), changed.calendar, changed.numeric, changed.hourCycle,
    expanded.baseName, expanded.minimize().baseName].join('/')
  const english = new Intl.Locale('en-US')
  const supported = Intl.Segmenter.supportedLocalesOf([english, 'xx-YY', 'en-US', 'de-DE'])
  let invalid = false
  try { new Intl.Locale('en_US') } catch (error) { invalid = error instanceof RangeError }
  const word = new Intl.Segmenter([english], { granularity: 'word' })
  const grapheme = new Intl.Segmenter(english)
  const segments = word.segment('Hi 👋!')
  let parts = ''
  for (const part of segments) parts += `/${part.segment}:${part.index}:${part.isWordLike}`
  const cluster = grapheme.segment('a\u0301😀')
  const containing = segments.containing
  let errors = 0
  try { containing.call({}, 0) } catch (error) { if (error instanceof TypeError) errors++ }
  try { new Intl.ListFormat([], 0 as any) } catch (error) { if (error instanceof TypeError) errors++ }
  if (errors !== 2 || containing.length !== 1 || containing.name !== 'containing' || Intl.DisplayNames.length !== 2 ||
      containing.call(cluster, 1)?.segment !== 'a\u0301') throw new Error('Intl method contracts')
  const options = word.resolvedOptions()
  const list = new Intl.ListFormat([english], { type: 'disjunction' })
  const listParts = list.formatToParts(['A', 'B'])
  const accepted = Intl.ListFormat.supportedLocalesOf([english, 'xx-YY', 'ja-JP'])
  return `${identity}|${new Intl.Locale(locale).toString()}|${locale.language}|${locale.script}|${locale.region}|${locale.baseName}|${supported}|${invalid}|` +
    `${options.granularity}|${parts}|${segments.containing(4)?.segment}|${cluster.containing(1)?.segment}|${cluster.containing(4)}|` +
    `${list.format(['A', 'B', 'C'])}|${listParts[1].type}|${listParts[1].value}|${list.format([])}|${list.resolvedOptions().type}|${accepted}|${numbers(english)}|${dates(english)}|${intlValues()}|${localeMethods(english)}|${intlReflection()}|${numberParts()}|${numberOptions()}|${displayNames()}|${relativeAndPlural()}`
}

function relativeAndPlural(): string {
  const relative = new Intl.RelativeTimeFormat('en-u-nu-arab', { numberingSystem: 'latn' } as Intl.RelativeTimeFormatOptions)
  const local = new Intl.RelativeTimeFormat('en-u-nu-arab', { numeric: 'auto' })
  let trace = ''
  for (const part of relative.formatToParts(-1234.5, 'days')) {
    trace += part.type + '/' + part.value + '/' + ('unit' in part ? part.unit : '-') + ':'
  }
  const options = local.resolvedOptions()
  const plural = new Intl.PluralRules('en', { minimumFractionDigits: 1 })
  const pluralOptions = plural.resolvedOptions()
  const compact = new Intl.PluralRules('fr', { notation: 'compact' } as Intl.PluralRulesOptions)
  const rounded = new Intl.PluralRules('en', { maximumFractionDigits: 0 }) as Intl.PluralRules & {
    selectRange(start: number, end: number): string
  }
  let failures = 0
  try { new Intl.RelativeTimeFormat('en', { numberingSystem: 'a' } as Intl.RelativeTimeFormatOptions) } catch (error) { if (error instanceof RangeError) failures++ }
  try { Intl.PluralRules.supportedLocalesOf('en', { localeMatcher: 'invalid' } as any) } catch (error) { if (error instanceof RangeError) failures++ }
  try { Intl.ListFormat.supportedLocalesOf('en', null as any) } catch (error) { if (error instanceof TypeError) failures++ }
  return `${trace}|${options.locale}:${options.numberingSystem}:${options.numeric}|${local.formatToParts(-1, 'day')[0].type}|` +
    `${compact.select(1000000)}:${pluralOptions.minimumFractionDigits}:${pluralOptions.pluralCategories}:${plural.select(1)}|` +
    `${rounded.select(0.6)}:${rounded.selectRange(2.01, 2.02)}:${rounded.selectRange(1, 2)}|${failures}`
}

function displayNames(): string {
  const locale = 'en-US'
  const language = new Intl.DisplayNames(locale, { type: 'language' })
  const region = new Intl.DisplayNames(locale, { type: 'region', fallback: 'none' })
  const script = new Intl.DisplayNames(locale, { type: 'script' })
  const calendar = new Intl.DisplayNames(locale, { type: 'calendar' })
  const currency = new Intl.DisplayNames(locale, { type: 'currency' })
  const fields = new Intl.DisplayNames(locale, { type: 'dateTimeField' })
  const method = Intl.DisplayNames.prototype.of
  let failures = 0
  try { region.of('USA') } catch (error) { if (error instanceof RangeError) failures++ }
  try { method.call({}, 'US') } catch (error) { if (error instanceof TypeError) failures++ }
  return [language.of('fr'), region.of('US'), region.of('XX') === undefined, script.of('Latn'), calendar.of('gregory'),
    currency.of('usd'), fields.of('year'), language.resolvedOptions().languageDisplay,
    Intl.DisplayNames.supportedLocalesOf([locale, 'xx-YY']).join(','), method.length, failures].join('/')
}

function numberParts(): string {
  const formatter = new Intl.NumberFormat('en-US', { useGrouping: true, signDisplay: 'always' })
  const percent = new Intl.NumberFormat('en-US', { style: 'percent' })
  const scientific = new Intl.NumberFormat('en-US', { notation: 'scientific' })
  const descriptor = Object.getOwnPropertyDescriptor(Intl.NumberFormat.prototype, 'formatToParts')!
  const parts = (format: Intl.NumberFormat, value: any) =>
    format.formatToParts(value).map(part => part.type + ':' + part.value).join(',')
  const range = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
  const endpoints = range.formatRangeToParts(1, 3).map(part => part.source + ':' + part.value).join(',')
  const rounded = new Intl.NumberFormat('en-US', { signDisplay: 'exceptZero' }).format(-0.0001)
  const mixed = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2, maximumSignificantDigits: 2, roundingPriority: "morePrecision" })
  return [mixed.format(1.23), mixed.format(.00123), new Intl.NumberFormat("en-US", { signDisplay: "exceptZero" }).format(Infinity), endpoints, range.formatRange(1, 3), rounded, parts(scientific, Infinity), parts(formatter, -1234.5), parts(formatter, '9007199254740993.25'), parts(formatter, -0),
    parts(formatter, Infinity), parts(formatter, NaN), parts(percent, .25), parts(scientific, .01),
    descriptor.value.length, descriptor.enumerable, descriptor.value === formatter.formatToParts].join('/')
}

function numberOptions(): string {
  const keys: string[] = []
  const observed = new Proxy({}, {
    get(_target, key) { keys.push(String(key)) },
    has() { throw new Error('unexpected has trap') },
  })
  new Intl.NumberFormat('en-US', observed)
  const { format, resolvedOptions } = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2, maximumFractionDigits: 2, roundingIncrement: 5,
    roundingMode: 'halfCeil', trailingZeroDisplay: 'stripIfInteger',
  } as Intl.NumberFormatOptions)
  const options = resolvedOptions.call(new Intl.NumberFormat('en-US')) as any
  const negative = new Intl.NumberFormat('en-US', {
    signDisplay: 'negative', maximumFractionDigits: 0,
  } as unknown as Intl.NumberFormatOptions)
  return [keys.join(','), format('1.025' as any), format('-1.025' as any), format(1),
    options.roundingIncrement, options.roundingMode, options.roundingPriority, options.trailingZeroDisplay,
    negative.format(-0), negative.format(-0.1), negative.format(-2), negative.format(-Infinity)].join('/')
}

function intlReflection(): string {
  const namespace = Intl
  const NumberFormatter = namespace['NumberFormat']
  const number = new NumberFormatter('en-US')
  const list = new namespace.ListFormat('en-US')
  const formatter = number.format
  const format = Object.getOwnPropertyDescriptor(NumberFormatter.prototype, 'format')!
  const constructor = Object.getOwnPropertyDescriptor(namespace, 'NumberFormat')!
  const resolved = namespace.NumberFormat.prototype.resolvedOptions
  const canon = namespace.getCanonicalLocales
  const locales = canon({ length: 4, 0: 'en-us', 2: 'de-de', 3: 'EN-US' } as any)
  let failures = 0
  try { Reflect.apply(resolved, list, []) } catch (error) { if (error instanceof TypeError) failures++ }
  try { canon(['en_US']) } catch (error) { if (error instanceof RangeError) failures++ }
  try { Reflect.apply(namespace.ListFormat, undefined, []) } catch (error) { if (error instanceof TypeError) failures++ }
  const identity = NumberFormatter === Intl.NumberFormat && number instanceof NumberFormatter &&
    Object.getPrototypeOf(number) === NumberFormatter.prototype && NumberFormatter.prototype.constructor === NumberFormatter
  const descriptor = constructor.value === NumberFormatter && constructor.configurable && constructor.writable &&
    !constructor.enumerable && format.configurable && !format.enumerable && !format.set && format.get!.length === 0
  const bound = formatter === number.format && formatter === Reflect.get(NumberFormatter.prototype, 'format', number)
  const legacy = Object.create(NumberFormatter.prototype)
  const chained = NumberFormatter.call(legacy, "en-US")
  return [legacy === chained, chained.format(123), Object.getOwnPropertySymbols(legacy)[0]?.description, identity, descriptor, bound, formatter(1234), resolved.call(number).locale,
    Object.prototype.toString.call(list), locales.join(','), failures].join('/')
}

function dates(locale: Intl.Locale): string {
  const formatter = new Intl.DateTimeFormat(locale, { timeZone: 'utc' })
  const start = new Date(Date.UTC(2024, 0, 1))
  const finish = Date.UTC(2024, 0, 3)
  const parts = formatter.formatRangeToParts(start, finish)
  let replay = ''
  let fields = ''
  for (const part of parts) {
    replay += part.value
    if (part.type === 'day') fields += part.source + '=' + part.value + '/'
  }
  const zone = new Intl.DateTimeFormat(locale, {
    timeZone: 'America/Los_Angeles', timeZoneName: 'shortOffset', hour: 'numeric',
  })
  const fractional = new Intl.DateTimeFormat('en', { minute: 'numeric', second: 'numeric', fractionalSecondDigits: 1, timeZone: 'UTC' })
  const interval = fractional.formatRangeToParts(234, 567)
  if (interval.filter(part => part.type === 'fractionalSecond').length !== 2 ||
      fractional.formatRange(234, 234) !== fractional.format(234)) throw new Error('fractional interval')
  const automatic = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
  if (automatic.format(-0, 'minute') !== 'this minute' || automatic.formatToParts(0, 'hours')[0]!.value !== 'this hour')
    throw new Error('relative zero')
  const minute = new Intl.DateTimeFormat('en', { dateStyle: 'long', timeStyle: 'short', timeZone: 'UTC' })
  if (minute.formatRange(1, 2) !== minute.format(1)) throw new Error('same visible endpoint')
  const polish = new Intl.RelativeTimeFormat('pl')
  const polishText = polish.format(1000, 'second')
  if (!polishText.includes(new Intl.NumberFormat('pl').format(1000)) ||
      polish.formatToParts(1000, 'second').map(part => part.value).join('') !== polishText) throw new Error('relative grouping')
  const styled = new Intl.DateTimeFormat('en-US', { dateStyle: 'short', timeZone: 'UTC' })
  const hour = new Intl.DateTimeFormat('en-US', { hour: '2-digit', hourCycle: 'h23', timeZone: '+02:00' })
  const zoneOptions = zone.resolvedOptions()
  return `${styled.format(start)}|${hour.resolvedOptions().hourCycle}|${formatter.format(start)}|${replay === formatter.formatRange(start, finish)}|${fields}|${zoneOptions.timeZone}|${zoneOptions.timeZoneName}`
}

function intlValues(): string {
  const keys = ['calendar', 'collation', 'currency', 'numberingSystem', 'timeZone', 'unit'] as const
  const expected = ['gregory', 'phonebk', 'USD', 'latn', 'America/New_York', 'kilogram']
  let trace = ''
  for (let index = 0; index < keys.length; index++) {
    const values = Intl.supportedValuesOf(keys[index])
    let found = false
    let sorted = true
    let previous = ''
    for (const value of values) {
      if (value === expected[index]) found = true
      if (value <= previous) sorted = false
      previous = value
    }
    trace += '/' + found + ':' + sorted
  }
  return trace
}

function localeMethods(english: Intl.Locale): string {
  const turkish = new Intl.Locale('tr-TR')
  const british = new Intl.Locale('en-GB')
  const date = new Date(Date.UTC(2024, 0, 2, 15, 4, 5))
  const plural = new Intl.PluralRules([english])
  const ordinal = new Intl.PluralRules(english, { type: 'ordinal' })
  const relative = new Intl.RelativeTimeFormat([english], { numeric: 'auto' })
  const collator = new Intl.Collator([english], { numeric: true, sensitivity: 'base' })
  return `${'I'.toLocaleLowerCase([turkish])}|${'i'.toLocaleUpperCase(turkish)}|${'a'.localeCompare('B', [english])}|` +
    `${date.toLocaleDateString([british], { timeZone: 'UTC' })}|${date.toLocaleTimeString(british, { timeZone: 'UTC' })}|` +
    `${plural.select(1)}|${plural.select(2)}|${ordinal.select(2)}|${relative.format(-1, 'day')}|${relative.format(2, 'week')}|` +
    `${collator.compare('File 2', 'file 10')}|${Intl.PluralRules.supportedLocalesOf([turkish])}|` +
    `${Intl.RelativeTimeFormat.supportedLocalesOf([british])}|${Intl.Collator.supportedLocalesOf([english])}`
}

function numbers(locale: Intl.Locale): string {
  const currency = new Intl.NumberFormat(locale, { currency: 'USD', style: 'currency', currencySign: 'accounting' })
  const unit = Intl.NumberFormat([locale], { style: 'unit', unit: 'kilogram', unitDisplay: 'narrow' })
  const compact = new Intl.NumberFormat(locale, { notation: 'compact', compactDisplay: 'long' })
  const plus = new Intl.NumberFormat(locale, { signDisplay: 'always', minimumFractionDigits: 1, maximumFractionDigits: 1 })
  const system = new Intl.NumberFormat(locale, { numberingSystem: 'arab' })
  const parts = currency.resolvedOptions()
  return `${currency.format(-12.34)}|${parts.currencySign}|${parts.currency}|${unit.format(3)}|${compact.format(2000)}|` +
    `${plus.format(12.25)}|${system.resolvedOptions().numberingSystem}|${system.format(1234)}|${(12.5).toLocaleString(locale)}|` +
    `${9007199254740995n.toLocaleString([locale])}|${Intl.NumberFormat.supportedLocalesOf(['xx-YY', locale])}`
}
