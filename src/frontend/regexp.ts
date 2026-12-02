import rewritePattern from 'regexpu-core'
import type ts from 'typescript'
import { fail } from './diagnostic.js'

const lineTerminators = '\\x0A\\x0D\\x{2028}\\x{2029}'
const whitespace = '\\x09-\\x0D\\x20\\xA0\\x{1680}\\x{2000}-\\x{200A}\\x{2028}\\x{2029}\\x{202F}\\x{205F}\\x{3000}\\x{FEFF}'
const nonWhitespace = '\\x00-\\x08\\x0E-\\x1F\\x21-\\x9F\\xA1-\\x{167F}\\x{1681}-\\x{1FFF}' +
  '\\x{200B}-\\x{2027}\\x{202A}-\\x{202E}\\x{2030}-\\x{205E}\\x{2060}-\\x{2FFF}' +
  '\\x{3001}-\\x{FEFE}\\x{FF00}-\\x{10FFFF}'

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
  const pattern = rewritten.replace(/\\(?:u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|[\s\S])|\[\^?\]|[\[\].^$]/g, (token) => {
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
    if (token === '\\s' || token === '\\S') {
      const ranges = token === '\\s' ? whitespace : nonWhitespace
      return insideClass ? ranges : '[' + ranges + ']'
    }
    if (!insideClass) {
      if (token === '.' && !flags.includes('s')) return '[^' + lineTerminators + ']'
      if (flags.includes('m')) {
        if (token === '^') return '(?:\\A|(?<=[' + lineTerminators + ']))'
        if (token === '$') return '(?=\\z|[' + lineTerminators + '])'
      }
    }
    return token
  })
  return { source, flags, chunks: pattern.match(/.{1,4096}/gsu) ?? [''] }
}
