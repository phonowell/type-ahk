import ts from 'typescript'

export function directAwait(node: ts.Expression | undefined): ts.AwaitExpression | undefined {
  while (node && ts.isParenthesizedExpression(node)) node = node.expression
  return node && ts.isAwaitExpression(node) ? node : undefined
}

export function awaitStatement(node: ts.Statement) {
  if (ts.isReturnStatement(node)) {
    const awaited = directAwait(node.expression)
    return awaited && { kind: 'return' as const, awaited }
  }
  if (ts.isVariableStatement(node) && node.declarationList.declarations.length === 1) {
    const declaration = node.declarationList.declarations[0]
    const awaited = directAwait(declaration?.initializer)
    return awaited && declaration && { kind: 'bind' as const, awaited, binding: declaration.name }
  }
  if (!ts.isExpressionStatement(node)) return
  const expression = node.expression
  const awaited = directAwait(expression)
  if (awaited) return { kind: 'discard' as const, awaited }
  if (ts.isBinaryExpression(expression) && expression.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
    const assigned = directAwait(expression.right)
    if (assigned) return { kind: 'assign' as const, awaited: assigned, target: expression.left }
  }
}
