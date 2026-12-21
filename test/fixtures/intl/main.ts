import { FileAppend } from 'type-ahk/ahk'
import { internationalization } from './scenario.ts'

FileAppend(internationalization(), '*', 'UTF-8-RAW')

const duration = new (Intl as any).DurationFormat('en-u-nu-arab', { numberingSystem: 'invalid' })
if (duration.resolvedOptions().numberingSystem !== 'arab') throw Error('duration numbering')
if (new Intl.NumberFormat('en', { numberingSystem: 'diak' }).format(0) !== '𑥐') throw Error('digit')
if (new Intl.NumberFormat('en-IN', { notation: 'compact' }).format(100000) !== '1L') throw Error('lakh')
