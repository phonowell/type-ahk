export const numberConstants = new Map([
  ['MAX_VALUE', Number.MAX_VALUE], ['MIN_VALUE', Number.MIN_VALUE], ['EPSILON', Number.EPSILON],
  ['MAX_SAFE_INTEGER', Number.MAX_SAFE_INTEGER], ['MIN_SAFE_INTEGER', Number.MIN_SAFE_INTEGER],
])

export { errorConstructors } from '../../error-intrinsics.js'

export const intlConstructors = {
  Locale: 'intlLocale', Segmenter: 'intlSegmenter', ListFormat: 'intlListFormat', NumberFormat: 'intlNumberFormat',
  DateTimeFormat: 'intlDateFormat',
  Collator: 'intlCollator', PluralRules: 'intlPluralRules', RelativeTimeFormat: 'intlRelativeTime',
} as const
