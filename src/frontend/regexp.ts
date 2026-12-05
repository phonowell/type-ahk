import rewritePattern from 'regexpu-core'
import regjsparser, { type RootNode } from 'regjsparser'
import type ts from 'typescript'
import { fail } from './diagnostic.js'

const lineTerminators = '\\x0A\\x0D\\x{2028}\\x{2029}'
const whitespace = '\\x09-\\x0D\\x20\\xA0\\x{1680}\\x{2000}-\\x{200A}\\x{2028}\\x{2029}\\x{202F}\\x{205F}\\x{3000}\\x{FEFF}'
const nonWhitespace = '\\x00-\\x08\\x0E-\\x1F\\x21-\\x9F\\xA1-\\x{167F}\\x{1681}-\\x{1FFF}' +
  '\\x{200B}-\\x{2027}\\x{202A}-\\x{202E}\\x{2030}-\\x{205E}\\x{2060}-\\x{2FFF}' +
  '\\x{3001}-\\x{FEFE}\\x{FF00}-\\x{10FFFF}'

const regexpParserFeatures = { namedGroups: true, lookbehind: true, modifiers: true } as const

function prepareBackreferences(pattern: string, flags: string): string {
  if (!/\\(?:[1-9]|k<)/.test(pattern)) return pattern
  const root = regjsparser.parse(pattern, flags, regexpParserFeatures)
  const slices: string[] = []
  let offset = 0
  const visit = (node: RootNode<typeof regexpParserFeatures>) => {
    switch (node.type) {
      case 'reference': {
        const condition = node.name ? '<' + node.name.value + '>' : String(node.matchIndex)
        slices.push(pattern.slice(offset, node.range[0]), '(?(' + condition + ')' + node.raw + '|)')
        offset = node.range[1]
        break
      }
      case 'alternative':
      case 'disjunction':
      case 'group':
      case 'quantifier':
        node.body.forEach(visit)
        break
    }
  }
  visit(root)
  return slices.length ? slices.join('') + pattern.slice(offset) : pattern
}

export function prepareRegExp(node: ts.RegularExpressionLiteral) {
  const close = node.text.lastIndexOf('/')
  try {
    return prepareRegExpPattern(node.text.slice(1, close), node.text.slice(close + 1))
  } catch (error) {
    return fail(node, error instanceof Error ? error.message : 'This regular expression could not be translated.')
  }
}

export function prepareRegExpPattern(source: string, flagText: string) {
  const flags = [...flagText].sort().join('')
  if (/[^dgimsuvy]|(.)\1|uv/.test(flags)) throw new SyntaxError('This regular expression uses an invalid flag.')
  const unicode = /[uv]/.test(flags)
  const literal = unicode && /^\\u(?:\{([\da-fA-F]+)\}|([\da-fA-F]{4}))$/.exec(source)
  if (literal) {
    const unit = Number.parseInt((literal[1] ?? literal[2])!, 16)
    if (unit >= 0xd800 && unit <= 0xdfff) return { source, flags, surrogate: unit }
  }
  const rewritten = prepareBackreferences(unicode ? rewritePattern(source, flags, {
      unicodePropertyEscapes: 'transform',
      unicodeSetsFlag: 'transform',
    }) : source, flags.replace('v', 'u'))
  if (!unicode)
    return { source, flags, chunks: rewritten === source ? undefined : rewritten.match(/.{1,4096}/gsu) }

  let insideClass = false
  const pattern = rewritten.replace(/\\(?:u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|[\s\S])|\[\^?\]|[\[\].^$]/g, (token) => {
    if (token.startsWith('\\u') && token.length > 2) {
      const digits = token[2] === '{' ? token.slice(3, -1) : token.slice(2)
      const point = Number.parseInt(digits, 16)
      if (point >= 0xd800 && point <= 0xdfff) {
        throw new SyntaxError('A Unicode regular expression cannot match an unpaired surrogate in AutoHotkey.')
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
