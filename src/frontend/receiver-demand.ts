import { intlConstructors } from '../intl-intrinsics.js'
import ts from 'typescript'
import { keyedConstructors } from '../keyed-collections.js'
import { binaryStorageConstructors } from '../binary-storage.js'
import { typedArrays } from '../typed-arrays.js'
import type { ReceiverDemand } from '../ahk.js'

const families = new Map<string, string>([
  ...[...keyedConstructors, 'Array', 'String', 'Date', 'RegExp'].map(label => [label, label] as const),
  ...[...binaryStorageConstructors].map(label => [label, 'Binary'] as const),
  ...Object.keys(intlConstructors).map(label => ['Intl.' + label, 'Intl.' + label] as const),
  ...Object.keys(typedArrays).map(label => [label, 'TypedArray'] as const),
])

// Track the origin of a value, never its declared type. A constructor alias
// denotes the constructor itself until a new expression or .prototype lookup.
export function receiverDemand(program: ts.Program) {
  const checker = program.getTypeChecker()
  const constructors = new Set<string>()
  const owners = new Map<string, Set<string>>()
  // String methods invoke these RegExp symbol protocols on their argument.
  const protocols = ['match', 'matchAll', 'replace', 'replaceAll', 'search', 'split']
  const shared = new Set([...protocols, 'toString', 'valueOf', 'join', 'toJSON', 'toISOString', 'toUTCString'])
  const dynamic = new Set<string>()
  const visiting = new Set<ts.Node>()
  let changed = false

  function origin(expr: ts.Expression, constructor = false): string | undefined {
    if (ts.isParenthesizedExpression(expr) || ts.isAsExpression(expr) || ts.isNonNullExpression(expr) ||
        ts.isTypeAssertionExpression(expr) || ts.isSatisfiesExpression(expr)) return origin(expr.expression, constructor)
    if (ts.isConditionalExpression(expr)) {
      const a = origin(expr.whenTrue, constructor)
      return a && a === origin(expr.whenFalse, constructor) ? a : undefined
    }
    if (ts.isPropertyAccessExpression(expr) && ts.isIdentifier(expr.expression) && expr.expression.text === 'Intl') {
      const declaration = checker.getSymbolAtLocation(expr.expression)?.valueDeclaration
      if (constructor && declaration && program.isSourceFileDefaultLibrary(declaration.getSourceFile()))
        return families.get('Intl.' + expr.name.text)
    }
    if (!constructor) {
      if (ts.isCallExpression(expr) && ts.isPropertyAccessExpression(expr.expression) &&
          expr.expression.name.text === 'getPrototypeOf' && ts.isIdentifier(expr.expression.expression) &&
          ['Reflect', 'Object'].includes(expr.expression.expression.text) && expr.arguments[0]) {
        const declaration = checker.getSymbolAtLocation(expr.expression.expression)?.valueDeclaration
        if (declaration && program.isSourceFileDefaultLibrary(declaration.getSourceFile()))
          return origin(expr.arguments[0])
      }
      if (ts.isNewExpression(expr)) return origin(expr.expression, true)
      if (ts.isStringLiteralLike(expr) || ts.isTemplateExpression(expr)) return 'String'
      if (ts.isArrayLiteralExpression(expr)) return 'Array'
      if (ts.isRegularExpressionLiteral(expr)) return 'RegExp'
      if (ts.isPropertyAccessExpression(expr) && expr.name.text === 'prototype') return origin(expr.expression, true)
    }
    if (!ts.isIdentifier(expr)) return
    let symbol = checker.getSymbolAtLocation(expr)
    if (symbol && symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol)
    const declaration = symbol?.valueDeclaration
    if (!declaration) return
    if (constructor && program.isSourceFileDefaultLibrary(declaration.getSourceFile())) return families.get(expr.text)
    if (!ts.isVariableDeclaration(declaration) || !ts.isIdentifier(declaration.name) || !declaration.initializer ||
        !ts.isVariableDeclarationList(declaration.parent) || !(declaration.parent.flags & ts.NodeFlags.Const) ||
        visiting.has(declaration)) return
    visiting.add(declaration)
    const result = origin(declaration.initializer, constructor)
    visiting.delete(declaration)
    return result
  }

  function observe(node: ts.Node) {
    if (ts.isIdentifier(node) && families.has(node.text)) {
      const symbol = ts.isShorthandPropertyAssignment(node.parent)
        ? checker.getShorthandAssignmentValueSymbol(node.parent) : checker.getSymbolAtLocation(node)
      const declaration = symbol?.valueDeclaration
      if (declaration && program.isSourceFileDefaultLibrary(declaration.getSourceFile())) constructors.add(node.text)
    }
  }
  function record(key: string, receiver?: ts.Expression) {
    if (key === 'setPrototypeOf' || key === '__proto__') changed = true
    const family = receiver && origin(receiver)
    if (!family) shared.add(key)
    else {
      const entries = owners.get(key) ?? new Set<string>()
      entries.add(family)
      owners.set(key, entries)
    }
  }
  function unknown(receiver?: ts.Expression) {
    const family = receiver && origin(receiver)
    if (!family) return false
    dynamic.add(family)
    return true
  }
  function finish(keys: ReadonlySet<string>): ReceiverDemand {
    const byFamily = new Map<string, ReadonlySet<string>>()
    if (!changed) {
      for (const family of new Set(families.values())) {
        const selected = new Set([...keys].filter(key =>
          shared.has(key) || !owners.has(key) || owners.get(key)!.has(family)))
        if (family === 'RegExp' && dynamic.has('String')) {
          for (const key of protocols) selected.add(key)
        }
        byFamily.set(family, selected)
      }
    }
    return { constructors, byFamily, dynamic, changed }
  }
  return { observe, record, unknown, finish }
}
