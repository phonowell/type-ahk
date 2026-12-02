import ts from 'typescript'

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
