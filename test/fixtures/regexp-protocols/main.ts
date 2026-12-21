import { FileAppend } from 'type-ahk/ahk'
import { regexpProtocols } from './scenario.ts'

FileAppend(regexpProtocols(), '*', 'UTF-8-RAW')

const astral = new RegExp('[𝌆]', 'u')
if (astral.test('\ud834') || !astral.test('𝌆')) throw Error('astral singleton')
if (!/^\p{RGI_Emoji}+$/v.test('👍🏻👩‍💻') || /^\p{RGI_Emoji}+$/v.test('👍🏻a')) throw Error('emoji')
