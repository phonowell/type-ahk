import ts from 'typescript'
import type { NumericCondition, NumericExpression, NumericFunction, NumericStatement } from '../../numeric-ir.js'
import type { Bindings } from '../bindings.js'

const unsupported = Symbol('unsupported native numeric operation')
const constant = (value: number): NumericExpression => ({ kind: 'constant', value })

export function lowerNativeNumbers(
  node: ts.FunctionDeclaration, body: ts.Block, bindings: Bindings,
): NumericFunction | undefined {
  if (node.asteriskToken || node.type?.kind !== ts.SyntaxKind.NumberKeyword || node.parameters.length > 8 ||
      !body.statements.length || !ts.isReturnStatement(body.statements.at(-1)!)) return
  type Slot = NumericFunction['parameters'][number]
  const slots = new Map<ts.Symbol, Slot>()
  let slotCount = 1
  const parameters: Slot[] = []
  // Slot zero holds the result; each byte view uses a pointer and a length.
  const add = (identifier: ts.Identifier, kind: Slot['kind'] = 'number'): Slot => {
    const symbol = bindings.symbol(identifier)
    if (slots.has(symbol) || slotCount >= 96) throw unsupported
    const slot = { kind, index: slotCount }
    slots.set(symbol, slot)
    slotCount += kind === 'bytes' ? 2 : 1
    return slot
  }
  const find = (identifier: ts.Identifier, kind: Slot['kind'] = 'number') => {
    const slot = slots.get(bindings.symbol(identifier))
    if (slot?.kind !== kind) throw unsupported
    return slot.index
  }
  const arithmetic = (operation: string, left: NumericExpression, right: NumericExpression): NumericExpression => {
    if (operation !== '+' && operation !== '-' && operation !== '*' && operation !== '/') throw unsupported
    return { kind: 'arithmetic', operation, left, right }
  }
  const expression = (node: ts.Expression | undefined): NumericExpression => {
    if (!node) throw unsupported
    if (ts.isParenthesizedExpression(node) || ts.isNonNullExpression(node)) return expression(node.expression)
    if (ts.isIdentifier(node)) return { kind: 'slot', index: find(node) }
    if (ts.isNumericLiteral(node)) return constant(Number(node.text))
    if (ts.isElementAccessExpression(node) && !node.questionDotToken && ts.isIdentifier(node.expression)) {
      return { kind: 'byte', view: find(node.expression, 'bytes'), index: expression(node.argumentExpression) }
    }
    if (ts.isPropertyAccessExpression(node) && !node.questionDotToken && ts.isIdentifier(node.expression) &&
        (node.name.text === 'length' || node.name.text === 'byteLength')) {
      return { kind: 'slot', index: find(node.expression, 'bytes') + 1 }
    }
    if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken) {
      return { kind: 'negative', value: expression(node.operand) }
    }
    if (ts.isBinaryExpression(node)) {
      return arithmetic(node.operatorToken.getText(), expression(node.left), expression(node.right))
    }
    throw unsupported
  }
  const condition = (node: ts.Expression | undefined): NumericCondition => {
    if (!node || node.kind === ts.SyntaxKind.TrueKeyword) return { kind: 'boolean', value: true }
    if (node.kind === ts.SyntaxKind.FalseKeyword) return { kind: 'boolean', value: false }
    if (ts.isParenthesizedExpression(node)) return condition(node.expression)
    if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken) {
      return { kind: 'not', value: condition(node.operand) }
    }
    if (!ts.isBinaryExpression(node)) throw unsupported
    const operator = node.operatorToken.getText()
    if (operator === '&&' || operator === '||') {
      return { kind: operator === '&&' ? 'and' : 'or', left: condition(node.left), right: condition(node.right) }
    }
    const operation = operator === '===' ? '==' : operator === '!==' ? '!=' : operator
    if (operation !== '<' && operation !== '<=' && operation !== '>' && operation !== '>=' &&
        operation !== '==' && operation !== '!=') throw unsupported
    return { kind: 'compare', operation, left: expression(node.left), right: expression(node.right) }
  }
  const store = (index: number, value: NumericExpression): NumericStatement => ({ kind: 'store', index, value })
  const update = (node: ts.Expression): NumericStatement => {
    if (ts.isParenthesizedExpression(node)) return update(node.expression)
    if (ts.isBinaryExpression(node) && ts.isIdentifier(node.left)) {
      const index = find(node.left)
      const operator = node.operatorToken.getText()
      const right = expression(node.right)
      if (operator === '=') return store(index, right)
      if (operator === '+=' || operator === '-=' || operator === '*=' || operator === '/=') {
        return store(index, arithmetic(operator[0]!, { kind: 'slot', index }, right))
      }
    }
    if ((ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node)) &&
        ts.isIdentifier(node.operand) &&
        (node.operator === ts.SyntaxKind.PlusPlusToken || node.operator === ts.SyntaxKind.MinusMinusToken)) {
      const index = find(node.operand)
      return store(index, arithmetic(node.operator === ts.SyntaxKind.PlusPlusToken ? '+' : '-', { kind: 'slot', index }, constant(1)))
    }
    throw unsupported
  }
  const declare = (node: ts.VariableDeclarationList): NumericStatement[] => {
    if (!(node.flags & (ts.NodeFlags.Let | ts.NodeFlags.Const)) || node.flags & ts.NodeFlags.Using) throw unsupported
    return node.declarations.map(({ name, initializer, type }) => {
      if (!ts.isIdentifier(name) || (type && type.kind !== ts.SyntaxKind.NumberKeyword)) throw unsupported
      const value = expression(initializer)
      return store(add(name).index, value)
    })
  }
  let hasLoop = false
  let loops = 0
  const block = (node: ts.Statement): NumericStatement[] => {
    if (ts.isBlock(node)) return node.statements.flatMap(block)
    if (ts.isVariableStatement(node) && !node.modifiers?.length) return declare(node.declarationList)
    if (ts.isExpressionStatement(node)) return [update(node.expression)]
    if (ts.isReturnStatement(node)) return [{ kind: 'return', value: expression(node.expression) }]
    if (ts.isIfStatement(node)) return [{
      kind: 'if', test: condition(node.expression), yes: block(node.thenStatement),
      no: node.elseStatement ? block(node.elseStatement) : [],
    }]
    if ((ts.isBreakStatement(node) || ts.isContinueStatement(node)) && !node.label && loops) {
      return [{ kind: ts.isBreakStatement(node) ? 'break' : 'continue' }]
    }
    if (ts.isWhileStatement(node) || ts.isForStatement(node)) {
      hasLoop = true
      const initializer = ts.isForStatement(node) ? node.initializer : undefined
      const initial = !initializer ? [] : ts.isVariableDeclarationList(initializer)
        ? declare(initializer) : [update(initializer)]
      const test = condition(ts.isForStatement(node) ? node.condition : node.expression)
      const step = ts.isForStatement(node) && node.incrementor ? [update(node.incrementor)] : []
      loops++
      const body = block(node.statement)
      loops--
      return [...initial, { kind: 'loop', test, body, step }]
    }
    throw unsupported
  }
  try {
    for (const parameter of node.parameters) {
      if (!ts.isIdentifier(parameter.name) || !parameter.type ||
          parameter.name.text === 'this' || parameter.initializer || parameter.questionToken || parameter.dotDotDotToken) return
      if (parameter.type.kind === ts.SyntaxKind.NumberKeyword) parameters.push(add(parameter.name))
      else if (ts.isTypeReferenceNode(parameter.type) && ts.isIdentifier(parameter.type.typeName) &&
          bindings.isStandard(parameter.type.typeName, 'Uint8Array')) parameters.push(add(parameter.name, 'bytes'))
      else return
    }
    const result = block(body)
    if (hasLoop) return {
      body: result, slots: slotCount, parameters,
      entryBinding: bindings.allocate('native_entry'), frameBinding: bindings.allocate('native_frame'),
    }
  } catch (error) {
    if (error !== unsupported) throw error
  }
}
