import { identifierSymbol } from './bindings.js'
import { receiverDemand } from './receiver-demand.js'
import { wellKnownSymbols } from '../symbol-intrinsics.js'
import ts from 'typescript'

// A property lookup can be routed through an alias or a borrowed method.
// Track keys across all modules and receiver families, never declared types.
const observable = new Set([
  'getOwnPropertyNames',
  'getOwnPropertyDescriptor', 'getOwnPropertyDescriptors', 'defineProperty', 'defineProperties',
  'hasOwn', 'hasOwnProperty', 'propertyIsEnumerable', '__lookupGetter__', '__lookupSetter__',
  '__defineGetter__', '__defineSetter__', 'ownKeys', 'stringify', 'assign',
])

const keyed = new Map([
  ['getOwnPropertyDescriptor', 1], ['defineProperty', 1], ['hasOwn', 1],
  ['hasOwnProperty', 0], ['propertyIsEnumerable', 0],
])
const reflect = new Set(['get', 'set', 'has', 'deleteProperty', 'defineProperty', 'getOwnPropertyDescriptor'])

export type DemandTrace = { reason: string, file?: string, line?: number, column?: number }

export function intrinsicDemand(files: readonly ts.SourceFile[], program: ts.Program,
  report?: (trace: DemandTrace) => void) {
  const receivers = receiverDemand(program)
  const checker = program.getTypeChecker()
  const keys = new Set(['toString', 'valueOf', 'join'])
  function add(key: string, receiver?: ts.Expression) {
    receivers.record(key, receiver)
    if (key === 'toJSON') keys.add('toISOString')
    if (key === 'toGMTString') keys.add('toUTCString')
    if (observable.has(key)) return true
    keys.add(key)
    return false
  }
  // Numeric loop counters cannot name prototype members. Check every use
  // of the binding in the loop, including closures and destructuring targets.
  const counters = new Map<ts.Symbol, boolean>()
  function numericCounter(expr: ts.Identifier) {
    const symbol = checker.getSymbolAtLocation(expr)
    const decl = symbol?.valueDeclaration
    if (!symbol || !decl || !ts.isVariableDeclaration(decl) || !decl.initializer ||
        !ts.isNumericLiteral(decl.initializer) || !ts.isVariableDeclarationList(decl.parent) ||
        !ts.isForStatement(decl.parent.parent) || symbol.declarations?.length !== 1) return false
    const loop = decl.parent.parent
    if (expr.getSourceFile() !== loop.getSourceFile() || expr.pos < loop.pos || expr.end > loop.end) return false
    if (counters.has(symbol)) return counters.get(symbol)
    const name = decl.name
    function unsafe(node: ts.Node): boolean {
      if (ts.isIdentifier(node) && node.text === expr.text && node !== name &&
          (ts.isShorthandPropertyAssignment(node.parent) || checker.getSymbolAtLocation(node) === symbol)) {
        const parent = node.parent
        if (ts.isElementAccessExpression(parent) && parent.argumentExpression === node) return false
        if (ts.isPrefixUnaryExpression(parent) || ts.isPostfixUnaryExpression(parent)) return false
        if (ts.isBinaryExpression(parent) && (parent.left !== node ||
            parent.operatorToken.kind < ts.SyntaxKind.FirstAssignment ||
            parent.operatorToken.kind > ts.SyntaxKind.LastAssignment)) return false
        return true
      }
      return ts.forEachChild(node, unsafe) ?? false
    }
    const numeric = !unsafe(decl.parent.flags & ts.NodeFlags.Let ? loop : loop.getSourceFile())
    counters.set(symbol, numeric)
    return numeric
  }
  const visiting = new Set<ts.Node>()
  function computed(expr: ts.Expression, receiver?: ts.Expression): boolean {
    if (ts.isParenthesizedExpression(expr) || ts.isAsExpression(expr) || ts.isNonNullExpression(expr))
      return computed(expr.expression, receiver)
    if (ts.isConditionalExpression(expr)) return computed(expr.whenTrue, receiver) || computed(expr.whenFalse, receiver)
    if (ts.isPropertyAccessExpression(expr) && ts.isIdentifier(expr.expression) && expr.expression.text === 'Symbol' &&
        wellKnownSymbols.some(name => name === expr.name.text)) {
      const declaration = checker.getSymbolAtLocation(expr.expression)?.valueDeclaration
      if (declaration && program.isSourceFileDefaultLibrary(declaration.getSourceFile())) return false
    }
    if (ts.isIdentifier(expr)) {
      if (numericCounter(expr)) return false
      const declaration = checker.getSymbolAtLocation(expr)?.valueDeclaration
      if (!declaration || !ts.isVariableDeclaration(declaration) || !declaration.initializer ||
          !ts.isVariableDeclarationList(declaration.parent) || !(declaration.parent.flags & ts.NodeFlags.Const) ||
          visiting.has(declaration)) return true
      visiting.add(declaration)
      const unknown = computed(declaration.initializer, receiver)
      visiting.delete(declaration)
      return unknown
    }
    // These operators cannot produce a string property name on normal
    // completion. Still traverse operands for independent property reads.
    if (ts.isNumericLiteral(expr) || ts.isBigIntLiteral(expr) || ts.isPrefixUnaryExpression(expr) ||
        ts.isPostfixUnaryExpression(expr) || ts.isBinaryExpression(expr) && [
          ts.SyntaxKind.MinusToken, ts.SyntaxKind.AsteriskToken, ts.SyntaxKind.SlashToken,
          ts.SyntaxKind.PercentToken, ts.SyntaxKind.AsteriskAsteriskToken, ts.SyntaxKind.AmpersandToken,
          ts.SyntaxKind.BarToken, ts.SyntaxKind.CaretToken, ts.SyntaxKind.LessThanLessThanToken,
          ts.SyntaxKind.GreaterThanGreaterThanToken, ts.SyntaxKind.GreaterThanGreaterThanGreaterThanToken,
        ].includes(expr.operatorToken.kind)) return false
    return !ts.isStringLiteralLike(expr) || add(expr.text, receiver)
  }
  function access(expr: ts.Expression, receiver?: ts.Expression) {
    return computed(expr, receiver) && !receivers.unknown(receiver)
  }
  // Compare value bindings, including shorthand property values. The globalThis
  // symbol is synthesized by TypeScript and has no library declaration.
  function globalReference(node: ts.Identifier) {
    const global = checker.resolveName(node.text, undefined, ts.SymbolFlags.Value, false)
    return !!global && identifierSymbol(checker, node) === global
  }
  function escapes(node: ts.Node): ts.Node | undefined {
    if (ts.isTypeNode(node) && !ts.isExpressionWithTypeArguments(node)) return
    receivers.observe(node)
    if (ts.isIdentifier(node) && ['Proxy', 'globalThis', 'eval'].includes(node.text) && globalReference(node)) return node
    if (ts.isIdentifier(node) && node.text === 'Reflect' && globalReference(node)) {
      const member = node.parent
      if (!(ts.isPropertyAccessExpression(member) || ts.isElementAccessExpression(member)) || member.expression !== node) return node
      const method = ts.isPropertyAccessExpression(member) ? member.name.text :
        ts.isElementAccessExpression(member) && ts.isStringLiteralLike(member.argumentExpression) ? member.argumentExpression.text : ''
      if (reflect.has(method)) {
        if (!ts.isCallExpression(member.parent) || member.parent.expression !== member) return node
        const args = member.parent.arguments
        if (method === 'set' && args[1] && computed(args[1], args[0])) return node
        if (!args[1] || args.some(ts.isSpreadElement) || access(args[1], args[0])) return node
      } else if (!['ownKeys', 'construct', 'apply', 'getPrototypeOf', 'setPrototypeOf', 'isExtensible', 'preventExtensions'].includes(method)) return node
    }
    if (ts.isPropertyAccessExpression(node)) {
      const key = node.name.text
      const call = node.parent
      if (['ownKeys', 'getOwnPropertyNames', 'getOwnPropertyDescriptors'].includes(key) &&
          ts.isCallExpression(call) && call.expression === node && !call.arguments.some(ts.isSpreadElement) &&
          receivers.unknown(call.arguments[0])) {
        keys.add(key)
      } else if (ts.isCallExpression(call) && call.expression === node && !call.arguments.some(ts.isSpreadElement) &&
          (keyed.has(key) || key === 'stringify' && call.arguments.length <= 1)) {
        if (key === 'stringify') add('toJSON')
        keys.add(key)
        const index = keyed.get(key)
        if (index !== undefined && (!call.arguments[index] || access(call.arguments[index], index === 0 ? node.expression : call.arguments[0]))) return node
      } else if (add(key, node.expression)) return node
    }
    if (ts.isElementAccessExpression(node)) {
      const parent = node.parent
      if (ts.isBinaryExpression(parent) && parent.left === node &&
          parent.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
          parent.operatorToken.kind <= ts.SyntaxKind.LastAssignment &&
          computed(node.argumentExpression, node.expression)) return node
      if (access(node.argumentExpression, node.expression)) return node
    }
    if (ts.isComputedPropertyName(node) && computed(node.expression)) return node
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.InKeyword && access(node.left, node.right)) return node
    if (ts.isBindingElement(node) || ts.isPropertyAssignment(node) || ts.isShorthandPropertyAssignment(node)) {
      const key = ts.isBindingElement(node) ? node.propertyName ?? node.name : node.name
      if ((ts.isIdentifier(key) || ts.isStringLiteralLike(key)) && add(key.text)) return node
    }
    return ts.forEachChild(node, escapes)
  }
  for (const file of files) {
    const boundary = escapes(file)
    if (!boundary) continue
    if (report) {
      const { line, character } = file.getLineAndCharacterOfPosition(boundary.getStart(file))
      report({ reason: ts.SyntaxKind[boundary.kind], file: file.fileName, line: line + 1, column: character + 1 })
    }
    return undefined
  }
  const demand = receivers.finish(keys)
  if (demand.changed && demand.dynamic.size) {
    report?.({ reason: 'dynamic prototype' })
    return
  }
  if (['Array', 'TypedArray', 'String', 'Date'].some(label => demand.dynamic.has(label))) keys.add('toLocaleString')
  report?.({ reason: demand.dynamic.size ? 'dynamic ' + [...demand.dynamic].sort().join(', ') : 'finite' })
  return { keys, demand }
}
