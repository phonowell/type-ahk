import unicodeFolds from 'regexpu-core/data/iu-foldings.js'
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
type PatternNode = RootNode<typeof regexpParserFeatures>
type Range = readonly [number, number]

export interface CharacterSetPattern {
  readonly ranges: readonly string[]
  readonly minimum: number
  readonly maximum: number
  readonly greedy: boolean
  readonly start: boolean
  readonly end: boolean
  readonly emptyStart: boolean
  readonly scanUnits: string
  readonly sequences?: readonly string[]
}

const whitespaceRanges: readonly Range[] = [
  [9, 13], [0x20, 0x20], [0xa0, 0xa0], [0x1680, 0x1680], [0x2000, 0x200a],
  [0x2028, 0x2029], [0x202f, 0x202f], [0x205f, 0x205f], [0x3000, 0x3000], [0xfeff, 0xfeff],
]
const wordRanges: readonly Range[] = [[48, 57], [65, 90], [95, 95], [97, 122]]
const lineRanges: readonly Range[] = [[10, 10], [13, 13], [0x2028, 0x2029]]

function mergedRanges(ranges: readonly Range[]): Range[] {
  const merged: Range[] = []
  for (const [first, last] of [...ranges].sort((left, right) => left[0] - right[0])) {
    const previous = merged.at(-1)
    if (previous && first <= previous[1] + 1) {
      merged[merged.length - 1] = [previous[0], Math.max(previous[1], last)]
    } else {
      merged.push([first, last])
    }
  }
  return merged
}

function invertRanges(sorted: readonly Range[], limit: number): Range[] {
  let next = 0
  const output: Range[] = []
  for (const [first, last] of sorted) {
    if (next < first) output.push([next, first - 1])
    next = last + 1
  }
  if (next < limit) output.push([next, limit - 1])
  return output
}

// Legacy Canonicalize uppercases individual UTF-16 units, excluding
// expansions and mappings from non-ASCII to ASCII. Unicode uses simple folding.
let legacyFolds: Map<number, number> | undefined
function caseFolds(unicode: boolean): ReadonlyMap<number, number> {
  if (unicode) return unicodeFolds
  if (!legacyFolds) {
    legacyFolds = new Map()
    for (let unit = 0; unit <= 0xffff; unit++) {
      const upper = String.fromCharCode(unit).toUpperCase()
      const target = upper.charCodeAt(0)
      if (upper.length === 1 && target !== unit && (unit < 128 || target >= 128)) legacyFolds.set(unit, target)
    }
  }
  return legacyFolds
}

function caseClosure(ranges: readonly Range[], folds?: ReadonlyMap<number, number>): readonly Range[] {
  if (!folds) return ranges
  const contains = (point: number) => ranges.some(([lo, hi]) => lo <= point && point <= hi)
  const targets = new Set<number>()
  for (const [point, target] of folds) {
    if (contains(point) || contains(target)) targets.add(target)
  }
  const expanded = [...ranges]
  for (const target of targets) expanded.push([target, target])
  for (const [point, target] of folds) if (targets.has(target)) expanded.push([point, point])
  return mergedRanges(expanded)
}

function atomRanges(node: PatternNode, dotAll: boolean, limit: number, folds?: ReadonlyMap<number, number>): readonly Range[] | undefined {
  switch (node.type) {
    case 'value':
      return caseClosure([[node.codePoint, node.codePoint]], folds)
    case 'dot':
      return dotAll ? [[0, limit - 1]] : invertRanges(lineRanges, limit)
    case 'characterClassEscape':
      switch (node.value) {
        case 'd': return [[48, 57]]
        case 'D': return invertRanges([[48, 57]], limit)
        case 's': return whitespaceRanges
        case 'S': return invertRanges(whitespaceRanges, limit)
        case 'w': return caseClosure(wordRanges, folds)
        case 'W': return invertRanges(caseClosure(wordRanges, folds), limit)
      }
      return
    case 'characterClass': {
      if (node.kind !== 'union') return
      const ranges: Range[] = []
      for (const member of node.body) {
        if (member.type === 'characterClassRange') {
          ranges.push([member.min.codePoint, member.max.codePoint])
        } else if (member.type !== 'unicodePropertyEscape') {
          const parts = atomRanges(member, dotAll, limit, folds)
          if (!parts) return
          ranges.push(...parts)
        } else return
      }
      const union = caseClosure(mergedRanges(ranges), folds)
      return node.negative ? invertRanges(union, limit) : union
    }
    default:
      return
  }
}

function prepareCharacterSet(rewritten: string, flags: string, unicode: boolean): CharacterSetPattern | undefined {
  const root = regjsparser.parse(rewritten, unicode ? 'u' : '', regexpParserFeatures)
  const emptyStart = root.type === 'disjunction' && root.body.length === 2 &&
    root.body[0]?.type === 'anchor' && root.body[0].kind === 'start'
  const branch = emptyStart ? root.body[1]! : root
  const body = branch.type === 'alternative' ? [...branch.body] : [branch]
  const first = body[0]
  const last = body.at(-1)
  const start = first?.type === 'anchor' && first.kind === 'start'
  const end = last?.type === 'anchor' && last.kind === 'end'
  if (start) body.shift()
  if (end) body.pop()
  if (body.length !== 1) return
  let atom = body[0]!
  let minimum = 1
  let maximum = 1
  let greedy = true
  if (atom.type === 'quantifier') {
    if (atom.body.length !== 1) return
    minimum = atom.min
    maximum = atom.max ?? -1
    greedy = atom.greedy
    atom = atom.body[0]!
  }
  if (atom.type === 'group' && atom.behavior === 'ignore' && !atom.modifierFlags && atom.body.length === 1) {
    atom = atom.body[0]!
  }
  if (flags.includes('m') && (emptyStart || minimum !== 1 || maximum !== 1)) return
  let ranges = atomRanges(atom, flags.includes('s'), unicode ? 0x110000 : 0x10000)
  if (flags.includes('i')) {
    if (ranges?.length !== 1 || ranges[0]![0] !== ranges[0]![1]) return
    ranges = caseClosure(ranges, caseFolds(unicode))
  }
  if (!ranges) return
  const asHex = (value: number) => value.toString(16).padStart(6, '0')
  const encoded = ranges.map(([first, last]) => asHex(first) + asHex(last)).join('')
  // An unanchored single atom can search a small BMP set directly. A
  // whole-string repetition can instead search its complement for a failure.
  const scan = !start && !end && minimum === 1 && maximum === 1 ? ranges
    : start && end && minimum <= 1 && maximum === -1 ? invertRanges(ranges, unicode ? 0x110000 : 0x10000) : []
  let scanUnits = ''
  if (scan.every(([lo, hi]) => lo > 0 && hi <= 0xffff && (hi < 0xd800 || lo > 0xdfff)) &&
      scan.reduce((n, [lo, hi]) => n + hi - lo + 1, 0) <= 128) {
    for (const [lo, hi] of scan) for (let point = lo; point <= hi; point++) scanUnits += asHex(point)
  }
  return { ranges: encoded.match(/.{1,3072}/g) ?? [], minimum, maximum, greedy, start, end, emptyStart, scanUnits }
}

// PCRE consumes supplementary characters as one point. Only fuse adjacent
// atoms that require both halves, never a quantified half or a capture boundary.
function pairedClass(high: PatternNode, low: PatternNode): string | undefined {
  const leads = atomRanges(high, false, 0x10000)
  const trails = atomRanges(low, false, 0x10000)
  if (!leads?.length || !trails?.length ||
      leads.some(([a, b]) => a < 0xd800 || b > 0xdbff) ||
      trails.some(([a, b]) => a < 0xdc00 || b > 0xdfff)) return
  const points: Range[] = []
  for (const [first, last] of leads) {
    for (let unit = first; unit <= last; unit++) {
      const offset = 0x10000 + (unit - 0xd800) * 1024 - 0xdc00
      for (const [a, b] of trails) points.push([offset + a, offset + b])
    }
  }
  const hex = (n: number) => '\\x{' + n.toString(16) + '}'
  return '[' + mergedRanges(points).map(([a, b]) => a === b ? hex(a) : hex(a) + '-' + hex(b)).join('') + ']'
}

function prepareCaptures(pattern: string, flags: string): { pattern: string; names: string[] } {
  const pairs = !flags.includes('u') && /\\u[dD][89aAbB]/.test(pattern)
  const legacy = !flags.includes('u') && /\\[A-Za-z0-9]/.test(pattern)
  if (!legacy && !pairs && !/\\(?:[1-9]|k<)|\(\?</.test(pattern)) return { pattern, names: [] }
  const root = regjsparser.parse(pattern, flags, regexpParserFeatures)
  const names: string[] = []
  const aliases = new Map<string, string>()
  const replacements: { range: Range; text: string }[] = []
  const alias = (capture: string): string => {
    const prior = aliases.get(capture)
    if (prior) return prior
    names.push(capture)
    const label = 'ts' + names.length
    aliases.set(capture, label)
    return label
  }
  const visit = (node: RootNode<typeof regexpParserFeatures>) => {
    switch (node.type) {
      case 'value':
        // The parser has already distinguished references from octal and identity escapes.
        if (legacy && node.raw.startsWith('\\') && node.codePoint <= 255 &&
            (node.kind === 'octal' || node.kind === 'identifier' || node.kind === 'controlLetter' ||
              node.raw === '\\' || /^\\[89]$/.test(node.raw))) {
          replacements.push({ range: node.range, text: '\\x' + node.codePoint.toString(16).padStart(2, '0') })
        }
        break
      case 'characterClass':
        if (legacy) node.body.forEach(part => {
          if (part.type === 'characterClassRange') {
            visit(part.min)
            visit(part.max)
          } else if (part.type === 'value') visit(part)
        })
        break
      case 'reference': {
        const name = node.name && alias(node.name.value)
        const condition = name ? '<' + name + '>' : String(node.matchIndex)
        const reference = name ? '\\k<' + name + '>' : '\\g{' + node.matchIndex + '}'
        replacements.push({ range: node.range, text: '(?(' + condition + ')' + reference + '|)' })
        break
      }
      case 'group':
        if (node.behavior === 'normal' && node.name) {
          replacements.push({ range: node.name.range, text: alias(node.name.value) })
        }
        node.body.forEach(visit)
        break
      case 'alternative':
        for (let i = 0; i < node.body.length; i++) {
          const first = node.body[i]!
          const second = node.body[i + 1]
          const text = pairs && second && pairedClass(first, second)
          if (text && second) {
            replacements.push({ range: [first.range[0], second.range[1]], text })
            i++
          } else visit(first)
        }
        break
      case 'disjunction':
      case 'quantifier':
        node.body.forEach(visit)
        break
    }
  }
  visit(root)
  let offset = 0
  const slices = replacements.map(({ range, text }) => {
    const prefix = pattern.slice(offset, range[0])
    offset = range[1]
    return prefix + text
  })
  return { pattern: slices.join('') + pattern.slice(offset), names }
}

export function prepareRegExp(node: ts.RegularExpressionLiteral) {
  const close = node.text.lastIndexOf('/')
  try {
    return prepareRegExpPattern(node.text.slice(1, close), node.text.slice(close + 1))
  } catch (error) {
    return fail(node, error instanceof Error ? error.message : 'This regular expression could not be translated.')
  }
}

export type MatcherData = string | number | readonly MatcherData[]

// PCRE cannot express arbitrary backwards assertions. Preserve the parsed
// expression for the directional matcher, including capture numbering in
// source order (which differs from execution order in lookbehind).
function matcherPlan(source: string, flags: string): MatcherData | undefined {
  if (flags.includes('v') || !/\(\?<([=!])|\)[*+?{]|\\[1-9]/.test(source)) return
  const tree = regjsparser.parse(source, flags, regexpParserFeatures)
  const names = ['']
  const folds = flags.includes('i') ? caseFolds(flags.includes('u')) : undefined
  let hasReference = false
  let needed = false
  let supported = true
  const sequence = (body: readonly PatternNode[]): MatcherData => ['seq', body.map(compile)]
  function nullable(node: PatternNode): boolean {
    switch (node.type) {
      case 'anchor': case 'reference': return true
      case 'quantifier': return !node.min || node.body.every(nullable)
      case 'group': return node.behavior !== 'normal' && node.behavior !== 'ignore' || node.body.every(nullable)
      case 'alternative': return node.body.every(nullable)
      case 'disjunction': return node.body.some(nullable)
      default: return false
    }
  }
  function compile(node: PatternNode): MatcherData {
    switch (node.type) {
      case 'alternative': return sequence(node.body)
      case 'disjunction': return ['choice', node.body.map(compile)]
      case 'anchor':
        if (node.kind === 'start' || node.kind === 'end') return [node.kind]
        break
      case 'group': {
        if (node.behavior === 'normal') {
          const id = names.length
          names.push(node.name?.value ?? '')
          return ['capture', id, sequence(node.body)]
        }
        if (node.behavior === 'ignore') {
          if (node.modifierFlags) break
          return sequence(node.body)
        }
        const backwards = node.behavior.toLowerCase().endsWith('behind')
        if (backwards) needed = true
        return ['assert', backwards ? -1 : 1, Number(node.behavior.startsWith('negative')), sequence(node.body)]
      }
      case 'quantifier': {
        const first = names.length
        const child = compile(node.body[0]!)
        if (node.body[0]?.type === 'group' && names.length > first &&
            (names.length > first + 1 || node.min === 0 && nullable(node.body[0]))) needed = true
        return ['repeat', child, node.min, node.max ?? -1, Number(node.greedy), first, names.length - first]
      }
      case 'reference':
        if (node.matchIndex !== undefined) {
          hasReference = true
          if (flags.includes('u')) needed = true
          return ['ref', node.matchIndex]
        }
        break
      default: {
        const ranges = atomRanges(node, flags.includes('s'), flags.includes('u') ? 0x110000 : 0x10000, folds)
        if (!ranges || ranges.length > 64) break
        return ['unit', ranges.flat()]
      }
    }
    supported = false
    return []
  }
  const root = compile(tree)
  if (!supported || !needed) return
  if (!folds || !hasReference) return [root, names]
  const hex = (point: number) => point.toString(16).padStart(6, '0')
  const pairs = [...folds].map(([point, target]) => hex(point) + hex(target)).join('')
  return [root, names, pairs.match(/.{1,3072}/g) ?? []]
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
  const matcher = matcherPlan(source, flags)
  if (matcher) return { source, flags, matcher }
  const { pattern: rewritten, names } = prepareCaptures(unicode ? rewritePattern(source, flags, {
      unicodePropertyEscapes: 'transform',
      unicodeSetsFlag: 'transform',
    }) : source, flags.replace('v', 'u'))
  // regexpu expands properties of strings to literal alternatives and a
  // final character class. Avoid recursive PCRE repetition over long inputs.
  if (flags.includes('v') && !/[im]/.test(flags) && /^\^\\p\{\w+\}\+\$$/.test(source) &&
      rewritten.startsWith('^(?:') && rewritten.endsWith(')+$')) {
    const alternatives = rewritten.slice(4, -3).split('|')
    const singles = alternatives.pop()!
    if (singles.startsWith('[') && alternatives.length &&
        alternatives.every(part => part && !/[\\|[\](){}^$+?.*]/.test(part.replaceAll('\\*', '')))) {
      const set = prepareCharacterSet(singles, flags, true)
      if (set) {
        const sequences: string[] = []
        for (let i = 0; i < alternatives.length; i += 100)
          sequences.push(alternatives.slice(i, i + 100).join('|').replaceAll('\\*', '*'))
        return { source, flags, set: { ...set, sequences } }
      }
    }
  }
  // Backreference translation can introduce PCRE-only syntax. Use the set matcher
  // only if the translated pattern is still a valid ECMAScript expression.
  if (!rewritten.includes("\\x{") && !/\\(?:[1-9]|k<)/.test(source)) {
    const set = prepareCharacterSet(rewritten, flags, unicode)
    if (set) return { source, flags, set }
  }

  let insideClass = false
  const pattern = rewritten.replace(/\\(?:u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|[\s\S])|\[\^?\]|[\[\].^$]/g, (token) => {
    if (token.startsWith('\\u') && token.length > 2) {
      if (!unicode && token[2] === '{') return token.slice(1)
      const digits = token[2] === '{' ? token.slice(3, -1) : token.slice(2)
      const point = Number.parseInt(digits, 16)
      if (point >= 0xd800 && point <= 0xdfff) {
        throw new SyntaxError('A regular expression cannot match an unpaired surrogate in AutoHotkey.')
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
  return { source, flags, names, chunks: pattern === source && !unicode ? undefined : pattern.match(/.{1,4096}/gsu) ?? [''] }
}
