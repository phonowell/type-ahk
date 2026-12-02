import ts from 'typescript'

export type SuspensionExpression = ts.AwaitExpression | ts.YieldExpression
export type SuspensionKind = 'await' | 'yield' | 'both'

export function containsSuspension(node: ts.Node, kind: SuspensionKind): boolean {
  if (ts.isFunctionLike(node) || ts.isClassLike(node)) return false
  if (kind === 'both' && ts.isReturnStatement(node) && node.expression) return true
  if (kind !== 'await' && ts.isYieldExpression(node)) return true
  if (kind !== 'yield' && (ts.isAwaitExpression(node) || ts.isForOfStatement(node) && node.awaitModifier ||
      ts.isVariableDeclarationList(node) && (node.flags & ts.NodeFlags.AwaitUsing) === ts.NodeFlags.AwaitUsing)) return true
  return ts.forEachChild(node, (child) => containsSuspension(child, kind) || undefined) ?? false
}

export type SuspensionLoop = ts.ForStatement | ts.WhileStatement | ts.DoStatement
export type EnumerationLoop = ts.ForOfStatement | ts.ForInStatement

export function suspendedLoop(
  statement: ts.Statement, requiresContinuation: (node: ts.Node) => boolean,
): SuspensionLoop | EnumerationLoop | undefined {
  while (ts.isLabeledStatement(statement)) statement = statement.statement
  if (ts.isForStatement(statement) || ts.isWhileStatement(statement) || ts.isDoStatement(statement) ||
      ts.isForOfStatement(statement) || ts.isForInStatement(statement)) {
    return requiresContinuation(statement) ? statement : undefined
  }
}
