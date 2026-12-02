import ts from 'typescript'
import type { BinaryOperator } from '../ahk.js'
import { fail, unsupported } from './diagnostic.js'
import type { Values } from './values.js'

const numeric = new Map<ts.SyntaxKind, BinaryOperator>([
  [ts.SyntaxKind.MinusToken, '-'],
  [ts.SyntaxKind.AsteriskToken, '*'],
  [ts.SyntaxKind.SlashToken, '/'],
  [ts.SyntaxKind.AsteriskAsteriskToken, '**'],
])

export const relationalOperators = new Map<ts.SyntaxKind, '<' | '<=' | '>' | '>='>([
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

export type BitwiseOperator = '&' | '|' | '^' | '~' | '<<' | '>>' | '>>>'
export type Operator = BinaryOperator | '%' | BitwiseOperator | '&&=' | '||=' | '??='

export const bigintOperators = new Map<ts.SyntaxKind, string>([
  [ts.SyntaxKind.PlusToken, '+'], [ts.SyntaxKind.MinusToken, '-'],
  [ts.SyntaxKind.AsteriskToken, '*'], [ts.SyntaxKind.SlashToken, '/'],
  [ts.SyntaxKind.PercentToken, '%'], [ts.SyntaxKind.AsteriskAsteriskToken, '**'],
  [ts.SyntaxKind.LessThanToken, '<'], [ts.SyntaxKind.LessThanEqualsToken, '<='],
  [ts.SyntaxKind.GreaterThanToken, '>'], [ts.SyntaxKind.GreaterThanEqualsToken, '>='],
  [ts.SyntaxKind.AmpersandToken, '&'], [ts.SyntaxKind.BarToken, '|'], [ts.SyntaxKind.CaretToken, '^'],
  [ts.SyntaxKind.LessThanLessThanToken, '<<'], [ts.SyntaxKind.GreaterThanGreaterThanToken, '>>'],
])

export const bitwiseOperators = new Map<ts.SyntaxKind, BitwiseOperator>([
  [ts.SyntaxKind.AmpersandToken, '&'],
  [ts.SyntaxKind.BarToken, '|'],
  [ts.SyntaxKind.CaretToken, '^'],
  [ts.SyntaxKind.LessThanLessThanToken, '<<'],
  [ts.SyntaxKind.GreaterThanGreaterThanToken, '>>'],
  [ts.SyntaxKind.GreaterThanGreaterThanGreaterThanToken, '>>>'],
])

export const logicalAssignment = new Map<ts.SyntaxKind, '&&=' | '||=' | '??='>([
  [ts.SyntaxKind.AmpersandAmpersandEqualsToken, '&&='],
  [ts.SyntaxKind.BarBarEqualsToken, '||='],
  [ts.SyntaxKind.QuestionQuestionEqualsToken, '??='],
])

export const compoundOperators = new Map<ts.SyntaxKind, ts.SyntaxKind>([
  [ts.SyntaxKind.PlusEqualsToken, ts.SyntaxKind.PlusToken],
  [ts.SyntaxKind.MinusEqualsToken, ts.SyntaxKind.MinusToken],
  [ts.SyntaxKind.AsteriskEqualsToken, ts.SyntaxKind.AsteriskToken],
  [ts.SyntaxKind.SlashEqualsToken, ts.SyntaxKind.SlashToken],
  [ts.SyntaxKind.PercentEqualsToken, ts.SyntaxKind.PercentToken],
  [ts.SyntaxKind.AsteriskAsteriskEqualsToken, ts.SyntaxKind.AsteriskAsteriskToken],
  [ts.SyntaxKind.AmpersandEqualsToken, ts.SyntaxKind.AmpersandToken],
  [ts.SyntaxKind.BarEqualsToken, ts.SyntaxKind.BarToken],
  [ts.SyntaxKind.CaretEqualsToken, ts.SyntaxKind.CaretToken],
  [ts.SyntaxKind.LessThanLessThanEqualsToken, ts.SyntaxKind.LessThanLessThanToken],
  [ts.SyntaxKind.GreaterThanGreaterThanEqualsToken, ts.SyntaxKind.GreaterThanGreaterThanToken],
  [ts.SyntaxKind.GreaterThanGreaterThanGreaterThanEqualsToken, ts.SyntaxKind.GreaterThanGreaterThanGreaterThanToken],
])

export function binaryOperator(
  node: ts.BinaryExpression, values: Values, token: ts.SyntaxKind = node.operatorToken.kind,
): Operator {
  const { left, right, operatorToken } = node
  const logical = logicalAssignment.get(token)
  if (logical) return logical
  const operator = token === ts.SyntaxKind.PercentToken ? '%' : numeric.get(token) ?? bitwiseOperators.get(token)
  if (operator) {
    values.require(left, 'number')
    values.require(right, 'number')
    return operator
  }

  switch (token) {
    case ts.SyntaxKind.PlusToken: {
      const kind = values.kind(left)
      const other = values.kind(right)
      if (kind === 'string' || other === 'string') return '.'
      if (kind !== 'number' || other !== 'number') {
        return fail(left, 'Addition requires two numbers or two strings.', 'AHK1003')
      }
      return '+'
    }
    case ts.SyntaxKind.EqualsEqualsEqualsToken:
    case ts.SyntaxKind.ExclamationEqualsEqualsToken: {
      const kind = values.kind(left)
      if (kind !== 'number' && kind !== 'string' && kind !== 'boolean') {
        return fail(left, 'Strict equality requires primitive values.', 'AHK1003')
      }
      values.require(right, kind)
      return token === ts.SyntaxKind.EqualsEqualsEqualsToken ? '==' : '!=='
    }
    case ts.SyntaxKind.AmpersandAmpersandToken:
    case ts.SyntaxKind.BarBarToken:
      values.require(left, 'boolean')
      values.require(right, 'boolean')
      return token === ts.SyntaxKind.AmpersandAmpersandToken ? '&&' : '||'
    default:
      return unsupported(operatorToken)
  }
}
