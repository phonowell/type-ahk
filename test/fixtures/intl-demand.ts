import { FileAppend } from 'type-ahk/ahk'

const namespace = Intl
const { NumberFormat: Format } = namespace
const number = new Format('en-US', { useGrouping: false })
const result = number.format(1234) === '1234' && 'i'.toLocaleUpperCase('tr') === 'İ'
  && [1000, 2000].toLocaleString('en-US') === '1,000,2,000'
FileAppend(result ? 'ok' : 'bad', '*', 'UTF-8-RAW')
