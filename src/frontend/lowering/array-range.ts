import ts from 'typescript'
import { call, name, type Expression, type Statement } from '../../ahk.js'
import type { Bindings } from '../bindings.js'

// Batch consecutive stores up to (but excluding) the next observable branch.
// Run the boundary iteration normally, including its increment and all effects.
export function arrayRangePrefix(loop: ts.ForStatement, bindings: Bindings): Statement[] {
  const { condition, incrementor, statement } = loop
  if (!condition || !ts.isBinaryExpression(condition) || !ts.isIdentifier(condition.left) ||
      condition.operatorToken.kind !== ts.SyntaxKind.LessThanEqualsToken ||
      !incrementor || !ts.isPostfixUnaryExpression(incrementor) || incrementor.operator !== ts.SyntaxKind.PlusPlusToken ||
      !ts.isIdentifier(incrementor.operand) || !ts.isBlock(statement) || statement.statements.length !== 2) return []
  const [store, branch] = statement.statements
  if (!store || !ts.isExpressionStatement(store) || !ts.isBinaryExpression(store.expression) ||
      store.expression.operatorToken.kind !== ts.SyntaxKind.EqualsToken || !branch || !ts.isIfStatement(branch) ||
      branch.elseStatement || !ts.isBinaryExpression(branch.expression) ||
      branch.expression.operatorToken.kind !== ts.SyntaxKind.EqualsEqualsEqualsToken ||
      !ts.isIdentifier(branch.expression.left)) return []
  const { left, right } = store.expression
  if (!ts.isElementAccessExpression(left) || !ts.isIdentifier(left.expression) || !ts.isIdentifier(right) ||
      !ts.isPostfixUnaryExpression(left.argumentExpression) || !ts.isIdentifier(left.argumentExpression.operand) ||
      left.argumentExpression.operator !== ts.SyntaxKind.PlusPlusToken) return []
  const cursor = left.argumentExpression.operand
  const item = condition.left
  const local = (id: ts.Identifier) => {
    if (bindings.isRuntimeUnbound(id)) return false
    const decl = bindings.symbol(id).valueDeclaration
    return decl && ts.isVariableDeclaration(decl) && ts.isIdentifier(decl.name) &&
      !bindings.isScriptReference(id) && !bindings.isCatchBinding(id) && decl.end <= loop.statement.pos
  }
  const bound = (node: ts.Expression): Expression | undefined =>
    ts.isNumericLiteral(node) ? { kind: 'number', value: Number(node.text) }
      : ts.isIdentifier(node) && local(node) && ![cursor, item].some(id => bindings.symbol(id) === bindings.symbol(node))
        ? name(bindings.identifier(node)) : undefined
  const end = bound(condition.right)
  const limit = bound(branch.expression.right)
  if (!end || !limit || ![item, cursor, left.expression].every(local) ||
      bindings.isImmutableBinding(item) || bindings.isImmutableBinding(cursor) ||
      bindings.symbol(item) !== bindings.symbol(right) || bindings.symbol(item) !== bindings.symbol(incrementor.operand) ||
      bindings.symbol(cursor) !== bindings.symbol(branch.expression.left) || bindings.symbol(item) === bindings.symbol(cursor)) return []
  const count = bindings.allocate('range_count')
  const targets = [bindings.identifier(item), bindings.identifier(cursor)]
  return [{
    kind: 'assignment', name: count,
    value: call(name('ts_runtime_appendRange'), [name(bindings.identifier(left.expression)), name(targets[0]!), end, name(targets[1]!), limit]),
  }, {
    kind: 'if', test: name(count),
    then: targets.map(target => ({ kind: 'assignment', name: target, operator: '+', value: name(count) })),
  }]
}
