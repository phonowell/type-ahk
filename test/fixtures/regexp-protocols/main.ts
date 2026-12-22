import { FileAppend } from 'type-ahk/ahk'
import { regexpProtocols } from './scenario.ts'

FileAppend(regexpProtocols(), '*', 'UTF-8-RAW')

const astral = new RegExp('[𝌆]', 'u')
if (astral.test('\ud834') || !astral.test('𝌆')) throw Error('astral singleton')
if (!/^\p{RGI_Emoji}+$/v.test('👍🏻👩‍💻') || /^\p{RGI_Emoji}+$/v.test('👍🏻a')) throw Error('emoji')

if (!/(?<=k)x/iu.test('Kx') || /(?<=k)x/i.test('Kx') ||
    !/(?<=σ)x/iu.test('ςx') || !/(?<=𐐀)x/iu.test('𐐨x') ||
    !/(?<=\w)x/iu.test('ſx') || /(?<=[^a-z])x/iu.test('Kx') ||
    !/(?<=ß)x/iu.test('ẞx') || /(?<=ß)x/iu.test('ssx'))
  throw Error('directional case folding')
if (!/^(.)\1$/iu.test('KK') || !/^(.)\1$/iu.test('𐐀𐐨') ||
    /^(.)\1$/iu.test('iı') || /^(.)\1$/iu.test('ſz')) throw Error('folded reference')
