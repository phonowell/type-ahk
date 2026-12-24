import ts from 'typescript'
import { call, name } from '../../ahk.js'
import type { Expression } from '../../ahk.js'
import { prepareRegExpPattern, type CharacterSetPattern, type MatcherData } from '../regexp.js'
import type { LoweringContext } from './context.js'

type RegExpContext = Pick<LoweringContext, 'bindings' | 'runtime'>

export function lowerStaticRegExp(context: RegExpContext, node: ts.CallExpression | ts.NewExpression, callee: ts.Expression): Expression | undefined {
  if (!ts.isIdentifier(callee) || !context.bindings.isStandard(callee, 'RegExp')) return
  const [pattern, flags, ...rest] = node.arguments ?? []
  if (!pattern || !ts.isStringLiteralLike(pattern) || flags && !ts.isStringLiteralLike(flags) || rest.length) return
  const text = flags?.text ?? ''
  let source: string
  try { source = new RegExp(pattern.text, text).source }
  catch (error) {
    if (!(error instanceof SyntaxError)) throw error
    context.runtime.add('regexpIntrinsic')
    return call(name('ts_runtime_regexpSyntax'), [{ kind: 'string', value: error.message }])
  }
  try {
    const compiled = prepareRegExpPattern(pattern.text, text)
    if (!compiled.chunks && (source !== compiled.source || !compiled.source)) {
      return lowerRegExpLiteral(context, { ...compiled, source, chunks: [compiled.source] })
    }
    return lowerRegExpLiteral(context, { ...compiled, source })
  } catch {
    return undefined
  }
}

export function lowerRegExpLiteral(context: RegExpContext, { source, flags, chunks, surrogate, set, names, matcher }: {
  source: string; flags: string; chunks?: readonly string[] | null | undefined; surrogate?: number; set?: CharacterSetPattern
  matcher?: MatcherData
  names?: readonly string[] | undefined
}): Expression {
  context.runtime.add('regexp')
  const args: Expression[] = [{ kind: 'string', value: source }, { kind: 'string', value: flags }]
  if (matcher) {
    const encode = (data: MatcherData): Expression => typeof data === 'string' ? { kind: 'string', value: data }
      : typeof data === 'number' ? { kind: 'number', value: data } : { kind: 'array', elements: data.map(encode) }
    args.push({ kind: 'array', elements: [] }, { kind: 'number', value: 0 },
      { kind: 'boolean', value: false }, { kind: 'boolean', value: false }, encode(matcher))
    return call(name('ts_runtime_RegExp'), args)
  }
  if (chunks || surrogate !== undefined || set || names?.length) {
    args.push({ kind: 'array', elements: (chunks ?? []).map((value) => ({ kind: 'string', value })) })
  }
  if (surrogate !== undefined || set || names?.length) args.push({ kind: 'number', value: surrogate ?? 0 })
  if (set) {
    args.push({
      kind: 'array', elements: [
        { kind: 'array', elements: set.ranges.map(value => ({ kind: 'string', value })) },
        { kind: 'number', value: set.minimum }, { kind: 'number', value: set.maximum },
        { kind: 'boolean', value: set.greedy }, { kind: 'boolean', value: set.start }, { kind: 'boolean', value: set.end },
        { kind: 'boolean', value: set.emptyStart }, { kind: 'string', value: set.scanUnits },
        ...set.sequences ? [{ kind: 'array' as const, elements: set.sequences.map(value => ({ kind: 'string' as const, value })) }] : [],
      ],
    })
  }
  if (names?.length) {
    if (!set) args.push({ kind: 'boolean', value: false })
    args.push({ kind: 'array', elements: names.map(value => ({ kind: 'string', value })) })
  }
  return call(name('ts_runtime_RegExp'), args)
}
