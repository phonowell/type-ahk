import ts from 'typescript'
import { call, name } from '../../ahk.js'
import type { Expression, Statement } from '../../ahk.js'
import { sourcePosition } from '../diagnostic.js'
import type { LoweringContext, Scope } from './context.js'

const maximumInteger = BigInt(Number.MAX_SAFE_INTEGER)

function wholeNumber(node: ts.Expression | undefined): bigint | undefined {
  if (!node || !ts.isNumericLiteral(node)) return
  const value = Number(node.text)
  if (Number.isSafeInteger(value) && value >= 0) return BigInt(value)
}

export function lowerIntegralReduction(
  node: ts.ForStatement, scope: Scope, loop: Statement,
  { assignments, bindings, expressions, statements, values }: Pick<LoweringContext,
    'assignments' | 'bindings' | 'expressions' | 'statements' | 'values'>,
): Statement {
  const { initializer, condition, incrementor, statement } = node
  if (scope.suspensionSites || !initializer || !ts.isVariableDeclarationList(initializer) ||
      !(initializer.flags & ts.NodeFlags.Let) || initializer.declarations.length !== 1) return loop
  const declaration = initializer.declarations[0]!
  if (!ts.isIdentifier(declaration.name)) return loop
  const first = wholeNumber(declaration.initializer)
  if (first === undefined || !condition || !ts.isBinaryExpression(condition) ||
      !ts.isIdentifier(condition.left) || !incrementor ||
      (!ts.isPrefixUnaryExpression(incrementor) && !ts.isPostfixUnaryExpression(incrementor)) ||
      incrementor.operator !== ts.SyntaxKind.PlusPlusToken || !ts.isIdentifier(incrementor.operand)) return loop
  const comparison = condition.operatorToken.kind
  if (comparison !== ts.SyntaxKind.LessThanToken && comparison !== ts.SyntaxKind.LessThanEqualsToken) return loop
  const bound = wholeNumber(condition.right)
  if (bound === undefined) return loop
  const index = bindings.identifier(declaration.name)
  if (bindings.identifier(condition.left) !== index || bindings.identifier(incrementor.operand) !== index) return loop

  const body = ts.isBlock(statement) ? statement.statements.length === 1 ? statement.statements[0] : undefined : statement
  if (!body || !ts.isExpressionStatement(body) || !ts.isBinaryExpression(body.expression)) return loop
  const { left, right, operatorToken } = body.expression
  if (operatorToken.kind !== ts.SyntaxKind.PlusEqualsToken || !ts.isIdentifier(left) ||
      bindings.isUnboundAmbient(left) || bindings.identifier(left) === index || values.kind(left) !== 'number') return loop

  let coefficient = 1n
  let indexUse = right
  if (ts.isBinaryExpression(right) && right.operatorToken.kind === ts.SyntaxKind.AsteriskToken) {
    const literal = wholeNumber(right.right)
    if (literal === undefined) return loop
    coefficient = literal
    indexUse = right.left
  }
  if (!ts.isIdentifier(indexUse) || bindings.identifier(indexUse) !== index) return loop

  const last = comparison === ts.SyntaxKind.LessThanToken ? bound - 1n : bound
  // The loop also has to terminate after the final increment.
  if (first > last || last >= maximumInteger) return loop
  const count = last - first + 1n
  const delta = (first + last) * count / 2n * coefficient
  if (delta <= 0n || delta > maximumInteger) return loop

  const current = expressions.lower(left, scope)
  const literal = (value: bigint): Expression => ({ kind: 'number', value: Number(value) })
  const upper = expressions.binary('<=', current, literal(maximumInteger - delta))
  const lower = expressions.binary('>=', current, literal(-maximumInteger))
  const integral = expressions.binary('==', current, call(name('Floor'), [current]))
  const isFloat = expressions.binary('is', current, name('Float'))
  // All summands are exact and nonnegative. These guards prove the same for each partial sum.
  const safe = expressions.binary('&&', expressions.binary('&&', isFloat, upper), expressions.binary('&&', lower, integral))
  const write = assignments.writeTarget(left, expressions.binary('+', current, literal(delta)), scope)
  return {
    kind: 'if', test: safe, then: [statements.expressionEffect(body.expression, write, scope)],
    otherwise: [loop], source: sourcePosition(node),
  }
}
