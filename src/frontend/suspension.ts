import ts from 'typescript'
import { classHeritage, decoratorsOf } from './classes.js'

export type SuspensionExpression = ts.AwaitExpression | ts.YieldExpression
export type SuspensionKind = 'await' | 'yield' | 'both'

export function containsSuspension(node: ts.Node, kind: SuspensionKind): boolean {
  if (ts.isClassLike(node)) {
    const parent = classHeritage(node)
    const suspends = (element: ts.Node) => decoratorsOf(element).some(({ expression }) => containsSuspension(expression, kind))
    return suspends(node) || !!parent && containsSuspension(parent, kind) || node.members.some((member) =>
      suspends(member) || !!member.name && ts.isComputedPropertyName(member.name) && containsSuspension(member.name.expression, kind))
  }
  if (ts.isFunctionLike(node)) {
    const name = node.name
    return !!name && ts.isComputedPropertyName(name) && containsSuspension(name.expression, kind)
  }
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
