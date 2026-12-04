export const mathConstants = new Map([
  ['E', Math.E],
  ['LN10', Math.LN10],
  ['LN2', Math.LN2],
  ['LOG10E', Math.LOG10E],
  ['LOG2E', Math.LOG2E],
  ['PI', Math.PI],
  ['SQRT1_2', Math.SQRT1_2],
  ['SQRT2', Math.SQRT2],
])

export const numberConstants = new Map([
  ['MAX_VALUE', Number.MAX_VALUE], ['MIN_VALUE', Number.MIN_VALUE], ['EPSILON', Number.EPSILON],
  ['MAX_SAFE_INTEGER', Number.MAX_SAFE_INTEGER], ['MIN_SAFE_INTEGER', Number.MIN_SAFE_INTEGER],
])

export const errorConstructors: Readonly<Record<string, string>> = {
  AggregateError: 'ts_runtime_AggregateError', Error: 'Error', TypeError: 'TypeError', ReferenceError: 'UnsetError', RangeError: 'ts_runtime_RangeError',
  SyntaxError: 'ts_runtime_SyntaxError', EvalError: 'ts_runtime_EvalError', URIError: 'ts_runtime_URIError',
}

export const intlConstructors = {
  Locale: 'intlLocale', Segmenter: 'intlSegmenter', ListFormat: 'intlListFormat', NumberFormat: 'intlNumberFormat',
  DateTimeFormat: 'intlDateFormat',
  Collator: 'intlCollator', PluralRules: 'intlPluralRules', RelativeTimeFormat: 'intlRelativeTime',
} as const
