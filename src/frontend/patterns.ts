import ts from 'typescript'
import type { Expression, RuntimeFunction } from '../ahk.js'
import { name } from '../ahk.js'
import { fail, unsupported } from './diagnostic.js'

type Target = ts.Identifier | ts.ElementAccessExpression | ts.PropertyAccessExpression
type Entry = { pattern: Pattern; initializer?: ts.Expression }
type Pattern = { kind: 'target'; node: Target }
  | { kind: 'array'; node: ts.Node; entries: readonly (Entry | undefined)[]; rest?: Pattern }
  | { kind: 'record'; entries: readonly (Entry & { key: ts.PropertyName })[]; rest?: Pattern }

export function bindingPattern(node: ts.BindingName): Pattern {
  if (ts.isIdentifier(node)) return { kind: 'target', node }
  if (ts.isArrayBindingPattern(node)) {
    const entries = []
    for (const element of node.elements) {
      if (ts.isOmittedExpression(element)) {
        entries.push(undefined)
        continue
      }
      const pattern = bindingPattern(element.name)
      if (element.dotDotDotToken) return { kind: 'array', node, entries, rest: pattern }
      entries.push({ pattern, ...(element.initializer && { initializer: element.initializer }) })
    }
    return { kind: 'array', node, entries }
  }
  const entries = []
  for (const element of node.elements) {
    const pattern = bindingPattern(element.name)
    if (element.dotDotDotToken) return { kind: 'record', entries, rest: pattern }
    const key = element.propertyName ?? element.name
    if (ts.isObjectBindingPattern(key) || ts.isArrayBindingPattern(key)) return unsupported(key)
    entries.push({ key, pattern, ...(element.initializer && { initializer: element.initializer }) })
  }
  return { kind: 'record', entries }
}

function assignmentDefault(node: ts.Expression): { pattern: Pattern; initializer?: ts.Expression } {
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
    return { pattern: assignmentPattern(node.left), initializer: node.right }
  }
  return { pattern: assignmentPattern(node) }
}

export function assignmentPattern(node: ts.Expression): Pattern {
  if (ts.isParenthesizedExpression(node)) return assignmentPattern(node.expression)
  if (ts.isIdentifier(node) || ts.isElementAccessExpression(node) || ts.isPropertyAccessExpression(node)) {
    return { kind: 'target', node }
  }
  if (ts.isArrayLiteralExpression(node)) {
    const entries = []
    for (const element of node.elements) {
      if (ts.isSpreadElement(element)) {
        return { kind: 'array', node, entries, rest: assignmentPattern(element.expression) }
      }
      entries.push(ts.isOmittedExpression(element) ? undefined : assignmentDefault(element))
    }
    return { kind: 'array', node, entries }
  }
  if (ts.isObjectLiteralExpression(node)) {
    const entries = []
    for (const property of node.properties) {
      if (ts.isSpreadAssignment(property)) {
        return { kind: 'record', entries, rest: assignmentPattern(property.expression) }
      }
      if (ts.isPropertyAssignment(property)) {
        entries.push({ key: property.name, ...assignmentDefault(property.initializer) })
      } else if (ts.isShorthandPropertyAssignment(property)) {
        entries.push({
          key: property.name,
          pattern: { kind: 'target' as const, node: property.name },
          ...(property.objectAssignmentInitializer && { initializer: property.objectAssignmentInitializer }),
        })
      } else return unsupported(property)
    }
    return { kind: 'record', entries }
  }
  return unsupported(node)
}

interface Operations {
  cache(value: Expression): string
  write(target: Target, value: Expression): void
  effect(value: Expression): void
  iterate(node: ts.Node, value: Expression, consume: (cursor: Expression, use: Operations) => void): void
  key(node: ts.PropertyName): Expression
  runtime(helper: RuntimeFunction, args: Expression[]): Expression
  withDefault(value: Expression, initializer: ts.Expression): Expression
}

function suspensionInPattern(node: ts.Node): ts.Node | undefined {
  if (ts.isFunctionLike(node) || ts.isClassLike(node)) return undefined
  if (ts.isAwaitExpression(node) || ts.isYieldExpression(node)) return node
  return ts.forEachChild(node, suspensionInPattern)
}

export function unpack(pattern: Pattern, value: Expression, use: Operations): void {
  if (pattern.kind === 'target') {
    use.write(pattern.node, value)
    return
  }
  if (pattern.kind === 'array') {
    const suspended = suspensionInPattern(pattern.node)
    if (suspended) return fail(suspended, 'Suspension inside an iterable destructuring pattern is unsupported.')
    use.iterate(pattern.node, value, (cursor, inner) => {
      const read = (property: string): Expression => ({
        kind: 'call', callee: { kind: 'member', object: cursor, property }, args: [],
      })
      for (const entry of pattern.entries) {
        if (!entry) {
          inner.effect(read('Skip'))
          continue
        }
        const item = read('Take')
        unpack(entry.pattern, entry.initializer ? inner.withDefault(item, entry.initializer) : item, inner)
      }
      if (pattern.rest) unpack(pattern.rest, read('Rest'), inner)
    })
    return
  }
  const source = name(use.cache(value))
  const excluded: Expression[] = []
  for (const entry of pattern.entries) {
    const key = use.key(entry.key)
    const storedKey = pattern.rest && ts.isComputedPropertyName(entry.key)
      ? name(use.cache(key)) : key
    excluded.push(storedKey)
    const property = use.runtime('optionalField', [source, storedKey])
    unpack(entry.pattern, entry.initializer ? use.withDefault(property, entry.initializer) : property, use)
  }
  if (pattern.rest) {
    unpack(pattern.rest, use.runtime('objectRest', [source, ...excluded]), use)
  }
}
