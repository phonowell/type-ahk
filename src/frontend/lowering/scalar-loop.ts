import ts from 'typescript'
import { call, name, type BinaryOperator, type Expression, type Statement } from '../../ahk.js'
import type { Bindings } from '../bindings.js'

const num = (value: number): Expression => ({ kind: 'number', value })
const str = (value: string): Expression => ({ kind: 'string', value })
const binary = (operator: BinaryOperator, left: Expression, right: Expression): Expression =>
  ({ kind: 'binary', operator, left, right })
const assign = (name: string, value: Expression): Statement => ({ kind: 'assignment', name, value })
const invoke = (fn: string, ...args: Expression[]) => call(name(fn), args)
const rejected = Symbol('not a closed scalar loop')
function requireShape(test: unknown): asserts test {
  if (!test) throw rejected
}

// A table may only cache a total, deterministic string expression of one byte.
// Locals hold literal strings. Numeric indexing must stay inside those strings.
function pureLookup(fn: ts.FunctionDeclaration) {
  if (!fn.body || fn.parameters.length !== 1 || fn.modifiers || fn.asteriskToken) return false
  const p = fn.parameters[0]!
  if (!ts.isIdentifier(p.name) || p.initializer || p.dotDotDotToken) return false
  const input = p.name.text
  const strings = new Map<string, string>()
  const integer = (v: ts.Expression): boolean => ts.isParenthesizedExpression(v) ? integer(v.expression)
    : ts.isIdentifier(v) ? v.text === input : ts.isNumericLiteral(v) ? Number.isSafeInteger(Number(v.text))
    : ts.isBinaryExpression(v) && [ts.SyntaxKind.AmpersandToken, ts.SyntaxKind.GreaterThanGreaterThanToken]
      .includes(v.operatorToken.kind) && integer(v.left) && integer(v.right)
  const text = (v: ts.Expression): boolean => {
    if (ts.isStringLiteral(v)) return true
    if (ts.isBinaryExpression(v)) return v.operatorToken.kind === ts.SyntaxKind.PlusToken && text(v.left) && text(v.right)
    if (!ts.isElementAccessExpression(v) || !ts.isIdentifier(v.expression)) return false
    const index = v.argumentExpression
    return ts.isBinaryExpression(index) && index.operatorToken.kind === ts.SyntaxKind.AmpersandToken &&
      integer(index) && ts.isNumericLiteral(index.right) && Number(index.right.text) >= 0 &&
      Number(index.right.text) < (strings.get(v.expression.text)?.length ?? 0)
  }
  for (const statement of fn.body.statements) {
    if (ts.isReturnStatement(statement)) return statement === fn.body.statements.at(-1) && !!statement.expression && text(statement.expression)
    if (!ts.isVariableStatement(statement)) return false
    for (const { name, initializer } of statement.declarationList.declarations) {
      if (!ts.isIdentifier(name) || name.text === input || !initializer || !ts.isStringLiteral(initializer)) return false
      strings.set(name.text, initializer.text)
    }
  }
  return false
}

type Scalar = { value: Expression; bound: number | 'string' }

// Speculate only on the straight-line prefix leading to a continue. Keep the
// ordinary loop immediately after it. A failed guard, a throwing conversion or
// a branch exit resumes from the first iteration that did not commit.
export function scalarLoop(loop: ts.ForStatement, bindings: Bindings): Statement[] {
  const { initializer, condition, incrementor, statement } = loop
  if (!initializer || !ts.isVariableDeclarationList(initializer) || initializer.declarations.length !== 1 ||
      !condition || !ts.isBinaryExpression(condition) || condition.operatorToken.kind !== ts.SyntaxKind.LessThanEqualsToken ||
      !ts.isNumericLiteral(condition.right) || !incrementor || !ts.isPostfixUnaryExpression(incrementor) ||
      incrementor.operator !== ts.SyntaxKind.PlusPlusToken || !ts.isBlock(statement)) return []
  const declaration = initializer.declarations[0]!
  const counter = declaration.name
  if (!ts.isIdentifier(counter) || !bindings.isScriptBinding(counter) || !declaration.initializer ||
      !ts.isNumericLiteral(declaration.initializer) || !ts.isIdentifier(condition.left) ||
      !ts.isIdentifier(incrementor.operand) || condition.left.text !== counter.text || incrementor.operand.text !== counter.text) return []
  const counterName = counter.text
  const lo = Number(declaration.initializer.text), hi = Number(condition.right.text)
  if (!Number.isInteger(lo) || !Number.isInteger(hi) || lo < 0 || hi > 255 || hi - lo < 8) return []
  const values = new Map<string, Scalar>()
  const guards: Expression[] = []
  const setup: Statement[] = [], body: Statement[] = [], commit: Statement[] = []
  const callees = new Set<string>()
  const outputs = new Map<string, string>()
  const index = bindings.allocate('scalar_index')
  values.set(counterName, { value: name(index), bound: hi })
  function read(id: ts.Identifier, type: 'string' | 'number'): Scalar {
    requireShape(bindings.isScriptBinding(id))
    const known = values.get(id.text)
    if (known) {
      requireShape(typeof known.bound === type)
      return known
    }
    const slot = bindings.allocate('scalar_input')
    setup.push(assign(slot, invoke('ts_runtime_loopInput', str(id.text))))
    guards.push(invoke('ts_runtime_loopPrimitive', name(slot), str(type)))
    const scalar: Scalar = { value: name(slot), bound: type === 'string' ? 'string' : 0x7fffffff }
    values.set(id.text, scalar)
    return scalar
  }
  function numeric(v: ts.Expression): Scalar {
    if (ts.isParenthesizedExpression(v)) return numeric(v.expression)
    if (ts.isIdentifier(v)) return read(v, 'number')
    if (ts.isNumericLiteral(v) && Number.isSafeInteger(Number(v.text))) return { value: num(Number(v.text)), bound: Number(v.text) }
    requireShape(ts.isBinaryExpression(v))
    const a = numeric(v.left), b = numeric(v.right)
    requireShape(typeof a.bound === 'number' && typeof b.bound === 'number')
    const op = v.operatorToken.kind
    if (op === ts.SyntaxKind.AmpersandToken || op === ts.SyntaxKind.GreaterThanGreaterThanToken) {
      requireShape(a.bound <= 0x7fffffff && ts.isNumericLiteral(v.right) && b.bound <= (op === ts.SyntaxKind.AmpersandToken ? 0x7fffffff : 31))
      return { value: binary(op === ts.SyntaxKind.AmpersandToken ? '&' : '>>', invoke('Integer', a.value), invoke('Integer', b.value)),
        bound: op === ts.SyntaxKind.AmpersandToken ? b.bound : a.bound }
    }
    requireShape([ts.SyntaxKind.PlusToken, ts.SyntaxKind.MinusToken, ts.SyntaxKind.AsteriskToken].includes(op))
    const bound = op === ts.SyntaxKind.AsteriskToken ? a.bound * b.bound : a.bound + b.bound
    requireShape(Number.isSafeInteger(bound))
    return { value: binary(op === ts.SyntaxKind.AsteriskToken ? '*' : op === ts.SyntaxKind.PlusToken ? '+' : '-', a.value, b.value), bound }
  }
  function text(v: ts.Expression): Expression {
    if (ts.isIdentifier(v)) return read(v, 'string').value
    if (ts.isStringLiteral(v)) return str(v.text)
    if (ts.isBinaryExpression(v) && v.operatorToken.kind === ts.SyntaxKind.PlusToken) return binary('.', text(v.left), text(v.right))
    requireShape(ts.isCallExpression(v) && !ts.isOptionalChain(v))
    const fn = v.expression
    if (ts.isPropertyAccessExpression(fn) && fn.name.text === 'fromCharCode' && ts.isIdentifier(fn.expression) &&
        bindings.isStandard(fn.expression, 'String') && !bindings.isScriptReference(fn.expression)) {
      guards.push(invoke('ts_runtime_originalCharCode'))
      requireShape(v.arguments.length > 0)
      return v.arguments.map(arg => {
        const scalar = numeric(arg)
        requireShape(typeof scalar.bound === 'number' && scalar.bound <= 65535)
        return invoke('Chr', binary('&', invoke('Integer', scalar.value), invoke('Integer', num(65535))))
      }).reduce((a, b) => binary('.', a, b))
    }
    requireShape(ts.isIdentifier(fn) && v.arguments.length === 1 && !ts.isSpreadElement(v.arguments[0]!))
    const arg = v.arguments[0]!
    if (['decodeURI', 'decodeURIComponent'].includes(fn.text) && bindings.isStandard(fn, fn.text) && !bindings.isScriptReference(fn))
      return invoke('ts_runtime_uriDecode', text(arg), str(fn.text === 'decodeURI' ? ';/?:@&=+$,#' : ''))
    const decl = bindings.symbol(fn).valueDeclaration
    requireShape(decl && ts.isFunctionDeclaration(decl) && decl.name && bindings.scriptFunction(decl) &&
      pureLookup(decl) && ts.isIdentifier(arg) && arg.text === counterName)
    callees.add(fn.text)
    const table = bindings.allocate('scalar_table')
    setup.push(assign(table, invoke('ts_runtime_loopTable', str(fn.text), name(bindings.identifier(decl.name)))))
    guards.push(name(table))
    return { kind: 'indexed', object: name(table), index: invoke('Integer', binary('+', name(index), num(1))) }
  }
  function write(id: ts.Identifier, scalar: Scalar) {
    requireShape(bindings.isScriptBinding(id) && id.text !== counterName && !outputs.has(id.text))
    const slot = bindings.allocate('scalar_result')
    outputs.set(id.text, slot)
    body.push(assign(slot, scalar.value))
    values.set(id.text, { ...scalar, value: name(slot) })
  }
  try {
    let test: Expression | undefined
    for (const item of statement.statements) {
      if (ts.isIfStatement(item)) {
        const e = item.expression
        requireShape(ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken &&
          ts.isContinueStatement(item.thenStatement) && !item.thenStatement.label)
        test = invoke('ts_runtime_strictEqual', text(e.left), text(e.right))
        break
      }
      if (ts.isExpressionStatement(item)) {
        const e = item.expression
        requireShape(ts.isPostfixUnaryExpression(e) && e.operator === ts.SyntaxKind.PlusPlusToken && ts.isIdentifier(e.operand))
        const old = read(e.operand, 'number')
        requireShape(old.value.kind === 'name')
        write(e.operand, { value: binary('+', old.value, num(1)), bound: 0x80000100 })
        commit.push(assign(old.value.text, values.get(e.operand.text)!.value))
        continue
      }
      requireShape(ts.isVariableStatement(item) && !(item.declarationList.flags & ts.NodeFlags.BlockScoped))
      for (const d of item.declarationList.declarations) {
        requireShape(ts.isIdentifier(d.name) && d.initializer && !values.has(d.name.text))
        const expr = d.initializer
        const concat = ts.isBinaryExpression(expr) && expr.operatorToken.kind === ts.SyntaxKind.PlusToken && ts.isCallExpression(expr.right)
        const value = concat ? { value: text(expr), bound: 'string' as const } : numeric(expr)
        requireShape(!values.has(d.name.text))
        write(d.name, value)
      }
    }
    requireShape(test && outputs.size && outputs.size < 16 && !callees.has(counterName))
    for (const key of callees) requireShape(!outputs.has(key))
    for (const key of [counterName, ...outputs.keys()]) guards.push(invoke('ts_runtime_loopWritable', str(key)))
    guards.push(binary('==', invoke('ts_runtime_loopInput', str(counterName)), num(lo)))
    body.push({ kind: 'if', test: { kind: 'unary', operator: '!', operand: test }, then: [{ kind: 'break' }] })
    const flush: Statement[] = []
    for (const [key, slot] of outputs) {
      const saved = bindings.allocate('scalar_saved')
      commit.push(assign(saved, name(slot)))
      flush.push({ kind: 'expression', expression: invoke('ts_runtime_scriptWrite', str(key), num(1),
        values.get(key)!.bound === 'string' ? name(saved) : invoke('Float', name(saved))) })
    }
    commit.push(assign(index, binary('+', name(index), num(1))))
    flush.push({ kind: 'expression', expression: invoke('ts_runtime_scriptWrite', str(counterName), num(1), name(index)) })
    return [...setup, { kind: 'if', test: guards.reduce((a, b) => binary('&&', a, b)), then: [
      assign(index, num(lo)),
      { kind: 'try', body: [{ kind: 'while', test: binary('<=', name(index), num(hi)), body: [...body, ...commit] }],
        catch: { body: [] } },
      { kind: 'if', test: binary('>', name(index), num(lo)), then: flush },
    ] }]
  } catch (error) {
    if (error !== rejected) throw error
    return []
  }
}
