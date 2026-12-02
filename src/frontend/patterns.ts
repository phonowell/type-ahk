import ts from 'typescript'
import type { Expression, RuntimeFunction } from '../ahk.js'
import { name } from '../ahk.js'
import { unsupported } from './diagnostic.js'

type Target = ts.Identifier | ts.ElementAccessExpression | ts.PropertyAccessExpression
type Key = number | ts.PropertyName
type Pattern = { kind: 'target'; node: Target } | {
  kind: 'array' | 'record'
  entries: readonly { key: Key; pattern: Pattern; initializer?: ts.Expression }[]
  rest?: { start: number; pattern: Pattern }
}

export function bindingPattern(node: ts.BindingName): Pattern {
  if (ts.isIdentifier(node)) return { kind: 'target', node }
  const isArray = ts.isArrayBindingPattern(node)
  const entries = []
  for (const [index, element] of node.elements.entries()) {
    if (ts.isOmittedExpression(element)) continue
    const pattern = bindingPattern(element.name)
    if (element.dotDotDotToken) {
      return { kind: isArray ? 'array' : 'record', entries, rest: { start: index, pattern } }
    }
    const key = isArray ? index : element.propertyName ?? element.name
    if (typeof key !== 'number' && (ts.isObjectBindingPattern(key) || ts.isArrayBindingPattern(key))) {
      return unsupported(key)
    }
    entries.push({ key, pattern, ...(element.initializer && { initializer: element.initializer }) })
  }
  return { kind: isArray ? 'array' : 'record', entries }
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
    for (const [key, element] of node.elements.entries()) {
      if (ts.isOmittedExpression(element)) continue
      if (ts.isSpreadElement(element)) {
        return { kind: 'array', entries, rest: { start: key, pattern: assignmentPattern(element.expression) } }
      }
      entries.push({ key, ...assignmentDefault(element) })
    }
    return { kind: 'array', entries }
  }
  if (ts.isObjectLiteralExpression(node)) {
    const entries = []
    for (const property of node.properties) {
      if (ts.isSpreadAssignment(property)) {
        return { kind: 'record', entries, rest: { start: 0, pattern: assignmentPattern(property.expression) } }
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
  key(node: ts.PropertyName): Expression
  runtime(helper: RuntimeFunction, args: Expression[]): Expression
  withDefault(value: Expression, initializer: ts.Expression): Expression
}

export function unpack(pattern: Pattern, value: Expression, use: Operations): void {
  if (pattern.kind === 'target') {
    use.write(pattern.node, value)
    return
  }
  const source = name(use.cache(value))
  const excluded: Expression[] = []
  for (const entry of pattern.entries) {
    const key: Expression = typeof entry.key === 'number'
      ? { kind: 'number', value: entry.key } : use.key(entry.key)
    const storedKey = pattern.rest && typeof entry.key !== 'number' && ts.isComputedPropertyName(entry.key)
      ? name(use.cache(key)) : key
    excluded.push(storedKey)
    const property = use.runtime(pattern.kind === 'array' ? 'arrayAt' : 'optionalField', [source, storedKey])
    unpack(entry.pattern, entry.initializer ? use.withDefault(property, entry.initializer) : property, use)
  }
  if (pattern.rest) {
    const tail = pattern.kind === 'array'
      ? use.runtime('arrayRest', [source, { kind: 'number', value: pattern.rest.start }])
      : use.runtime('objectRest', [source, ...excluded])
    unpack(pattern.rest.pattern, tail, use)
  }
}
