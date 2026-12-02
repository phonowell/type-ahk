import rewritePattern from 'regexpu-core'
import type ts from 'typescript'
import { fail } from './diagnostic.js'

export function prepareRegExp(node: ts.RegularExpressionLiteral) {
  const close = node.text.lastIndexOf('/')
  const source = node.text.slice(1, close)
  const flags = [...node.text.slice(close + 1)].sort().join('')
  if (/[^dgimsuvy]/.test(flags)) return fail(node, 'This regular expression uses an unsupported flag.')
  if (!/[uv]/.test(flags)) return { source, flags }
  let rewritten: string
  try {
    rewritten = rewritePattern(source, flags, {
      unicodePropertyEscapes: 'transform',
      unicodeSetsFlag: 'transform',
    })
  } catch (error) {
    return fail(node, error instanceof Error ? error.message : 'This Unicode regular expression could not be translated.')
  }

  let insideClass = false
  const pattern = rewritten.replace(/\\(?:u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|[\s\S])|\[\^?\]|[\[\].]/g, (token) => {
    if (token.startsWith('\\u') && token.length > 2) {
      const digits = token[2] === '{' ? token.slice(3, -1) : token.slice(2)
      const point = Number.parseInt(digits, 16)
      if (point >= 0xd800 && point <= 0xdfff) {
        return fail(node, 'A Unicode regular expression cannot match an unpaired surrogate in AutoHotkey.')
      }
      return '\\x{' + digits + '}'
    }
    if (token === '[') insideClass = true
    if (token === ']') insideClass = false
    if (token === '[]') return '(?!)'
    if (token === '[^]') return '[\\s\\S]'
    if (token === '.' && !insideClass && !flags.includes('s')) return '[^\\x0A\\x0D\\x{2028}\\x{2029}]'
    return token
  })
  return { source, flags, chunks: pattern.match(/.{1,4096}/gsu) ?? [''] }
}
