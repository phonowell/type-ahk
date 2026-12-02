import ts from 'typescript'

export function directAwait(node: ts.Expression | undefined): ts.AwaitExpression | undefined {
  while (node && ts.isParenthesizedExpression(node)) node = node.expression
  return node && ts.isAwaitExpression(node) ? node : undefined
}

export function suspensionStatement<T extends ts.AwaitExpression | ts.YieldExpression>(
  node: ts.Statement, match: (value: ts.Expression | undefined) => T | undefined,
) {
  if (ts.isReturnStatement(node)) {
    const awaited = match(node.expression)
    return awaited && { kind: 'return' as const, awaited }
  }
  if (ts.isVariableStatement(node) && node.declarationList.declarations.length === 1) {
    const declaration = node.declarationList.declarations[0]
    const awaited = match(declaration?.initializer)
    return awaited && declaration && { kind: 'bind' as const, awaited, binding: declaration.name, flags: node.declarationList.flags }
  }
  if (!ts.isExpressionStatement(node)) return
  const expression = node.expression
  const awaited = match(expression)
  if (awaited) return { kind: 'discard' as const, awaited }
  if (ts.isBinaryExpression(expression) && expression.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
    const assigned = match(expression.right)
    if (assigned) return { kind: 'assign' as const, awaited: assigned, target: expression.left }
  }
}

export function directYield(node: ts.Expression | undefined): ts.YieldExpression | undefined {
  while (node && ts.isParenthesizedExpression(node)) node = node.expression
  return node && ts.isYieldExpression(node) ? node : undefined
}

export type SuspensionExpression = ts.AwaitExpression | ts.YieldExpression

export function containsSuspension(node: ts.Node, kind: SuspensionExpression['kind']): boolean {
  if (ts.isFunctionLike(node) || ts.isClassLike(node)) return false
  return node.kind === kind || (ts.forEachChild(node, (child) => containsSuspension(child, kind) || undefined) ?? false)
}

export type SuspensionLoop = ts.ForStatement | ts.WhileStatement | ts.DoStatement
export type EnumerationLoop = ts.ForOfStatement | ts.ForInStatement

export function suspendedLoop(
  statement: ts.Statement, kind: SuspensionExpression['kind'],
): SuspensionLoop | EnumerationLoop | undefined {
  while (ts.isLabeledStatement(statement)) statement = statement.statement
  if (ts.isForStatement(statement) || ts.isWhileStatement(statement) || ts.isDoStatement(statement) ||
      ts.isForOfStatement(statement) || ts.isForInStatement(statement)) {
    return containsSuspension(statement, kind) ? statement : undefined
  }
}
