import { FileAppend } from 'type-ahk/ahk'
import { internationalization } from './scenario.ts'

FileAppend(internationalization(), '*', 'UTF-8-RAW')

const duration = new (Intl as any).DurationFormat('en-u-nu-arab', { numberingSystem: 'invalid' })
if (duration.resolvedOptions().numberingSystem !== 'arab') throw Error('duration numbering')
if (new Intl.NumberFormat('en', { numberingSystem: 'diak' }).format(0) !== '𑥐') throw Error('digit')
if (new Intl.NumberFormat('en-IN', { notation: 'compact' }).format(100000) !== '1L') throw Error('lakh')
const dateDigits = new Intl.DateTimeFormat('en', { numberingSystem: 'diak', timeZone: 'UTC', year: 'numeric' })
if (dateDigits.format(0) !== '𑥑𑥙𑥗𑥐') throw Error('date digits')
const relativeDigits = new Intl.RelativeTimeFormat('en-u-nu-diak')
if (!relativeDigits.format(3, 'day').includes('𑥓')) throw Error('relative digits')

const india = new Intl.NumberFormat('en-IN', { notation: 'compact' })
if (india.format(1e9) !== '100Cr' || india.format(-1e11) !== '-10KCr' ||
    india.format(1e12) !== '1LCr' || india.format(1e15) !== '1000LCr' ||
    india.format(99999) !== '1L' || india.format(9999999) !== '1Cr' ||
    india.format(9999999999) !== '1KCr' || india.format(1250000000n) !== '125Cr')
  throw Error('Indian compact scale')
const indiaParts = india.formatToParts(12300000000)
if (indiaParts.at(-1)?.type !== 'compact' || indiaParts.at(-1)?.value !== 'KCr' ||
    indiaParts.map(part => part.value).join('') !== '1.2KCr') throw Error('Indian compact parts')
const preciseIndia = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 2 })
if (preciseIndia.format(1234500000) !== '123.45Cr') throw Error('Indian compact precision')

const grouped = new Intl.NumberFormat('en-US').formatRangeToParts(1234, 5678)
if (grouped.filter(part => part.type === 'group').map(part => part.source).join('/') !== 'startRange/endRange' ||
    grouped.filter(part => part.type === 'integer').map(part => part.value).join('/') !== '1/234/5/678')
  throw Error('grouped range parts')
