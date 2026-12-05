export { numberConstants } from '../../number-intrinsics.js'

export { errorConstructors } from '../../error-intrinsics.js'

export const intlConstructors = {
  Locale: 'intlLocale', Segmenter: 'intlSegmenter', ListFormat: 'intlListFormat', NumberFormat: 'intlNumberFormat',
  DateTimeFormat: 'intlDateFormat',
  Collator: 'intlCollator', PluralRules: 'intlPluralRules', RelativeTimeFormat: 'intlRelativeTime',
} as const
