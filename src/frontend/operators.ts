import ts from 'typescript'
import type { BinaryOperator } from '../ahk.js'
import { fail, unsupported } from './diagnostic.js'
import type { Values } from './values.js'

const numeric = new Map<ts.SyntaxKind, BinaryOperator>([
  [ts.SyntaxKind.MinusToken, '-'],
  [ts.SyntaxKind.AsteriskToken, '*'],
  [ts.SyntaxKind.LessThanToken, '<'],
  [ts.SyntaxKind.LessThanEqualsToken, '<='],
  [ts.SyntaxKind.GreaterThanToken, '>'],
  [ts.SyntaxKind.GreaterThanEqualsToken, '>='],
])

export function unaryOperator(node: ts.PrefixUnaryExpression, values: Values): '!' | '+' | '-' {
  switch (node.operator) {
    case ts.SyntaxKind.ExclamationToken:
      values.require(node.operand, 'boolean')
      return '!'
    case ts.SyntaxKind.PlusToken:
      values.require(node.operand, 'number')
      return '+'
    case ts.SyntaxKind.MinusToken:
      values.require(node.operand, 'number')
      return '-'
    default:
      return unsupported(node)
  }
}

export function binaryOperator(node: ts.BinaryExpression, values: Values): BinaryOperator {
  const { left, right, operatorToken } = node
  const operator = numeric.get(operatorToken.kind)
  if (operator) {
    values.require(left, 'number')
    values.require(right, 'number')
    return operator
  }

  switch (operatorToken.kind) {
    case ts.SyntaxKind.PlusToken: {
      const kind = values.kind(left)
      if (kind !== 'number' && kind !== 'string') {
        return fail(left, 'Addition requires two numbers or two strings.', 'AHK1003')
      }
      values.require(right, kind)
      return kind === 'number' ? '+' : '.'
    }
    case ts.SyntaxKind.EqualsEqualsEqualsToken:
    case ts.SyntaxKind.ExclamationEqualsEqualsToken: {
      const kind = values.kind(left)
      if (kind !== 'number' && kind !== 'string' && kind !== 'boolean') {
        return fail(left, 'Strict equality requires primitive values.', 'AHK1003')
      }
      values.require(right, kind)
      return operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken ? '==' : '!=='
    }
    case ts.SyntaxKind.AmpersandAmpersandToken:
    case ts.SyntaxKind.BarBarToken:
      values.require(left, 'boolean')
      values.require(right, 'boolean')
      return operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken ? '&&' : '||'
    default:
      return unsupported(operatorToken)
  }
}

export function isAssignment(node: ts.Expression): node is ts.BinaryExpression {
  return ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken
}
