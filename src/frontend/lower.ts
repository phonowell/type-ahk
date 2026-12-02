import ts from 'typescript'
import { call, name } from '../ahk.js'
import type { Expression, FunctionDeclaration, IndexedValue, RuntimeFunction, Statement } from '../ahk.js'
import { Bindings, integerParameter } from './bindings.js'
import { jumpDepth, labeledIteration } from './control.js'
import { fail, sourcePosition, unsupported } from './diagnostic.js'
import { binaryOperator, compoundOperators, unaryOperator } from './operators.js'
import type { Operator } from './operators.js'
import { assignmentPattern, bindingPattern, unpack } from './patterns.js'
import { Values } from './values.js'

interface Scope {
  kind: 'global' | 'local'
  callbacks: FunctionDeclaration[]
  globals: Set<string>
  closureAnchor?: string
}

const arrayCallbacks = {
  forEach: 'arrayEach',
  map: 'arrayMap',
  filter: 'arrayFilter',
} as const

export class Lowering {
  readonly runtime = new Set<RuntimeFunction>()
  private readonly bindings: Bindings
  private readonly values: Values

  constructor(
    checker: ts.TypeChecker, libraryFunctions: ReadonlyMap<ts.Symbol, string>,
    nativeDeclarations: string, caseSensitive: boolean,
  ) {
    this.bindings = new Bindings(checker, libraryFunctions, nativeDeclarations, caseSensitive)
    this.values = new Values(checker)
  }

  module(source: ts.SourceFile): Statement[] {
    const scope: Scope = { kind: 'global', callbacks: [], globals: new Set() }
    const body = this.statements(source.statements, scope)
    return [...scope.callbacks, ...body]
  }

  private statements(nodes: readonly ts.Statement[], scope: Scope): Statement[] {
    return nodes.flatMap((node) => this.statement(node, scope))
  }

  private statement(node: ts.Statement, scope: Scope): Statement[] {
    return this.lowerStatement(node, scope).map((statement) =>
      statement.source ? statement : { ...statement, source: sourcePosition(node) })
  }

  private lowerStatement(node: ts.Statement, scope: Scope): Statement[] {
    if (ts.isImportDeclaration(node) || ts.isInterfaceDeclaration(node) ||
        ts.isTypeAliasDeclaration(node) || ts.isEmptyStatement(node)) return []
    if (ts.isExportDeclaration(node)) {
      if (node.attributes || node.exportClause && ts.isNamespaceExport(node.exportClause)) return unsupported(node)
      return []
    }
    if (ts.isBlock(node)) return this.statements(node.statements, scope)

    if (ts.isVariableStatement(node)) {
      if (node.modifiers?.some((modifier) => modifier.kind !== ts.SyntaxKind.ExportKeyword)) {
        return unsupported(node)
      }
      return this.declarations(node.declarationList, scope)
    }

    if (ts.isFunctionDeclaration(node)) {
      if ((!ts.isSourceFile(node.parent) && !ts.isFunctionLike(node.parent.parent)) ||
          !node.name || !node.body || node.asteriskToken ||
          node.modifiers?.some((modifier) => modifier.kind !== ts.SyntaxKind.ExportKeyword &&
            modifier.kind !== ts.SyntaxKind.DefaultKeyword)) return unsupported(node)

      const anchor = scope.kind === 'local'
        ? scope.closureAnchor ??= this.bindings.allocate('closure')
        : undefined
      return [this.function(this.bindings.identifier(node.name), node, node.body, anchor)]
    }

    if (ts.isExpressionStatement(node)) return [this.effect(node.expression, scope)]

    if (ts.isReturnStatement(node)) {
      return [node.expression
        ? { kind: 'return', value: this.expression(node.expression, scope) }
        : { kind: 'return' }]
    }

    if (ts.isIfStatement(node)) {
      this.values.require(node.expression, 'boolean')
      const test = this.expression(node.expression, scope)
      return [{
        kind: 'if',
        test,
        then: this.branch(node.thenStatement, scope),
        ...(node.elseStatement ? { otherwise: this.branch(node.elseStatement, scope) } : {}),
      }]
    }

    if (ts.isWhileStatement(node)) {
      this.values.require(node.expression, 'boolean')
      return [{
        kind: 'while', test: this.expression(node.expression, scope), body: this.branch(node.statement, scope),
      }]
    }
    if (ts.isDoStatement(node)) {
      this.values.require(node.expression, 'boolean')
      const exit = this.exitUnless(this.expression(node.expression, scope), node.expression)
      return this.loopWithPrologue([exit], [], this.branch(node.statement, scope), scope)
    }
    if (ts.isForStatement(node)) {
      const { initializer, condition, incrementor, statement } = node
      const init = !initializer ? [] : ts.isVariableDeclarationList(initializer)
        ? this.declarations(initializer, scope) : [this.effect(initializer, scope)]
      const test = []
      if (condition) {
        this.values.require(condition, 'boolean')
        test.push(this.exitUnless(this.expression(condition, scope), condition))
      }
      const next = incrementor ? [this.effect(incrementor, scope)] : []
      return [...init, ...this.loopWithPrologue(next, test, this.branch(statement, scope), scope)]
    }
    if (ts.isForOfStatement(node)) return [this.arrayLoop(node, scope)]
    if (ts.isBreakStatement(node) || ts.isContinueStatement(node)) {
      return [{ kind: ts.isBreakStatement(node) ? 'break' : 'continue', depth: jumpDepth(node) }]
    }
    if (ts.isLabeledStatement(node)) {
      const body = this.branch(node.statement, scope)
      return labeledIteration(node) ? body : [{ kind: 'once', body }]
    }
    if (ts.isSwitchStatement(node)) return this.switchStatement(node, scope)
    if (ts.isThrowStatement(node)) {
      const operand = node.expression
      if (ts.isIdentifier(operand) && this.bindings.isCatchBinding(operand)) {
        return [{ kind: 'throw', value: name(this.bindings.identifier(operand)) }]
      }
      this.values.requireValue(operand)
      return [{ kind: 'throw', value: this.expression(operand, scope) }]
    }
    if (ts.isTryStatement(node)) {
      const clause = node.catchClause
      const binding = clause?.variableDeclaration?.name
      const catchTarget = !binding ? undefined : ts.isIdentifier(binding)
        ? this.bindings.identifier(binding) : this.bindings.allocate('caught')
      const prepare = binding && catchTarget && !ts.isIdentifier(binding)
        ? this.unpackBinding(binding, name(catchTarget), scope, false) : []
      return [{
        kind: 'try', body: this.branch(node.tryBlock, scope),
        ...(clause && { catch: {
          ...(catchTarget && { binding: catchTarget }),
          body: [...prepare, ...this.branch(clause.block, scope)],
        } }),
        ...(node.finallyBlock && { finally: this.branch(node.finallyBlock, scope) }),
      }]
    }

    return unsupported(node)
  }

  private switchStatement(node: ts.SwitchStatement, scope: Scope): Statement[] {
    const type = this.values.kind(node.expression)
    if (type !== 'string' && type !== 'number' && type !== 'boolean') return unsupported(node.expression)
    const discriminant = this.bindings.allocate('switch_value')
    const selected = this.bindings.allocate('switch_start')
    const number = (value: number): Expression => ({ kind: 'number', value })
    const clauses = node.caseBlock.clauses
    const tests: Statement[] = []
    let fallback = clauses.length + 1
    for (const [index, clause] of clauses.entries()) {
      if (!ts.isCaseClause(clause)) {
        fallback = index + 1
        continue
      }
      this.values.require(clause.expression, type)
      const noMatch = this.binary('==', name(selected), number(0))
      const equals = this.binary('==', name(discriminant), this.expression(clause.expression, scope))
      tests.push({
        kind: 'if', test: this.binary('&&', noMatch, equals),
        then: [{ kind: 'assignment', name: selected, value: number(index + 1) }],
        source: sourcePosition(clause),
      })
    }
    return [
      { kind: 'declaration', scope: scope.kind, name: discriminant, value: this.expression(node.expression, scope) },
      { kind: 'declaration', scope: scope.kind, name: selected, value: number(0) },
      ...tests,
      {
        kind: 'if', test: this.binary('==', name(selected), number(0)),
        then: [{ kind: 'assignment', name: selected, value: number(fallback) }],
      },
      { kind: 'once', body: clauses.map((clause, index) => ({
        kind: 'if', test: this.binary('<=', name(selected), number(index + 1)),
        then: this.statements(clause.statements, scope), source: sourcePosition(clause),
      })) },
    ]
  }

  private declarations(list: ts.VariableDeclarationList, scope: Scope): Statement[] {
    const { flags, declarations } = list
    if (flags & ts.NodeFlags.Using || !(flags & (ts.NodeFlags.Let | ts.NodeFlags.Const))) return unsupported(list)
    return declarations.flatMap((declaration) => {
      const { name, initializer } = declaration
      const value = initializer ? this.expression(initializer, scope) : this.runtimeCall('undefined', [])
      if (initializer) this.values.requireValue(initializer)
      return this.unpackBinding(name, value, scope)
    })
  }

  private effect(node: ts.Expression, scope: Scope): Statement {
    const value = this.expression(node, scope)
    const source = sourcePosition(node)
    if (value.kind === 'call') return { kind: 'expression', expression: value, source }
    if (value.kind === 'assign-value') return { kind: 'assignment', name: value.name, value: value.value, source }
    if (value.kind === 'indexed-write') return { kind: 'indexed-assignment', target: value.target, value: value.value, source }
    return { kind: 'declaration', scope: scope.kind, name: this.bindings.allocate('discard'), value, source }
  }

  private exitUnless(test: Expression, node: ts.Expression): Statement {
    return { kind: 'if', test: { kind: 'unary', operator: '!', operand: test }, then: [{ kind: 'break' }], source: sourcePosition(node) }
  }

  private loopWithPrologue(
    next: Statement[], test: Statement[], body: Statement[], scope: Scope,
  ): Statement[] {
    const always: Expression = { kind: 'boolean', value: true }
    if (!next.length) return [{ kind: 'while', test: always, body: [...test, ...body] }]
    // AHK continue jumps to the beginning of its loop. Run the step there after the first pass.
    const first = this.bindings.allocate('first_iteration')
    return [
      { kind: 'declaration', scope: scope.kind, name: first, value: always },
      { kind: 'while', test: always, body: [
        { kind: 'if', test: name(first), then: [
          { kind: 'assignment', name: first, value: { kind: 'boolean', value: false } },
        ], otherwise: next },
        ...test, ...body,
      ] },
    ]
  }

  private branch(node: ts.Statement, scope: Scope): Statement[] {
    return ts.isBlock(node) ? this.statements(node.statements, scope) : this.statement(node, scope)
  }

  private function(
    functionName: string, node: ts.FunctionDeclaration | ts.FunctionExpression | ts.ArrowFunction,
    body: ts.ConciseBody, anchor?: string,
  ): FunctionDeclaration {
    const scope: Scope = { kind: 'local', callbacks: [], globals: new Set() }
    const parameters: FunctionDeclaration['parameters'][number][] = []
    const defaults: Statement[] = []
    let rest: string | undefined
    let canOmit = false
    for (const parameter of node.parameters) {
      const identifier = ts.isIdentifier(parameter.name) ? parameter.name : undefined
      if (identifier?.text === 'this') return unsupported(parameter)
      if (identifier) this.values.requireValue(identifier)
      const binding = identifier ? this.bindings.identifier(identifier) : this.bindings.allocate('parameter')
      if (parameter.dotDotDotToken) {
        rest = binding
      } else {
        canOmit ||= !!(parameter.questionToken || parameter.initializer)
        parameters.push({ name: binding, ...(canOmit && { optional: true }) })
        if (canOmit) defaults.push(this.initializeParameter(binding, parameter, scope))
      }
      if (!identifier) defaults.push(...this.unpackBinding(parameter.name, name(binding), scope))
    }

    const statements: Statement[] = ts.isBlock(body)
      ? this.statements(body.statements, scope)
      : [{ kind: 'return', value: this.expression(body, scope), source: sourcePosition(body) }]

    // An AHK nested function needs a capture to get a fresh identity per outer call.
    if (anchor) statements.unshift({ kind: 'assignment', name: anchor, value: { kind: 'name', text: anchor } })
    if (scope.closureAnchor) statements.unshift({
      kind: 'declaration', scope: 'local', name: scope.closureAnchor, value: { kind: 'boolean', value: false },
    })
    return {
      kind: 'function', name: functionName, parameters, ...(rest && { rest }),
      globals: [...scope.globals], body: [...scope.callbacks, ...defaults, ...statements],
      source: sourcePosition(node),
    }
  }

  private initializeParameter(binding: string, parameter: ts.ParameterDeclaration, scope: Scope): Statement {
    const unset = { kind: 'unary', operator: '!', operand: call(name('IsSet'), [name(binding)]) } as const
    const undefinedValue = this.runtimeCall('undefined', [])
    const test = parameter.initializer ? this.binary('||', unset, this.binary('==', name(binding), undefinedValue)) : unset
    return {
      kind: 'if', test, then: [{
        kind: 'assignment', name: binding,
        value: parameter.initializer ? this.expression(parameter.initializer, scope) : undefinedValue,
      }], source: sourcePosition(parameter),
    }
  }

  private expression(node: ts.Expression, scope: Scope): Expression {
    if (ts.isParenthesizedExpression(node)) return this.expression(node.expression, scope)
    if (ts.isNonNullExpression(node)) return this.expression(node.expression, scope)
    if (ts.isAsExpression(node) || ts.isTypeAssertionExpression(node)) {
      const inner = node.expression
      if (ts.isIdentifier(inner) && this.bindings.isCatchBinding(inner)) {
        this.values.requireValue(node)
        return name(this.bindings.identifier(inner))
      }
      if (this.values.kind(node) !== this.values.kind(inner)) return unsupported(node)
      return this.expression(inner, scope)
    }
    if (ts.isSatisfiesExpression(node)) return this.expression(node.expression, scope)
    if (ts.isOptionalChain(node)) return this.chain(node, scope, (value) => value)
    if (node.kind === ts.SyntaxKind.NullKeyword) return this.runtimeCall('null', [])
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return this.stringValue(node)
    if (ts.isTemplateExpression(node)) return this.template(node, scope)
    if (ts.isNumericLiteral(node)) {
      const value = Number(node.text)
      if (!Number.isFinite(value)) return fail(node, 'Only finite numeric literals are supported.')
      return { kind: 'number', value }
    }
    if (node.kind === ts.SyntaxKind.TrueKeyword || node.kind === ts.SyntaxKind.FalseKeyword) {
      return { kind: 'boolean', value: node.kind === ts.SyntaxKind.TrueKeyword }
    }
    if (ts.isArrayLiteralExpression(node)) {
      this.values.require(node, 'array')
      return this.arrayElements(node.elements, scope)
    }
    if (ts.isObjectLiteralExpression(node)) return this.record(node, scope)
    if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
      const member = ts.isPropertyAccessExpression(node) && this.bindings.namespaceMember(node)
      return member ? this.reference(member) : this.readMember(node, scope, this.expression(node.expression, scope))
    }
    if (ts.isIdentifier(node)) return this.reference(node)
    if (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) return this.callback(node, scope)
    if (ts.isCallExpression(node)) return this.call(node, scope)
    if (ts.isVoidExpression(node)) {
      return {
        kind: 'sequence', first: this.expression(node.expression, scope),
        last: this.runtimeCall('undefined', []),
      }
    }
    if (ts.isConditionalExpression(node)) {
      this.values.require(node.condition, 'boolean')
      return {
        kind: 'conditional', test: this.expression(node.condition, scope),
        yes: this.expression(node.whenTrue, scope), no: this.expression(node.whenFalse, scope),
      }
    }
    if ((ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node)) &&
        (node.operator === ts.SyntaxKind.PlusPlusToken || node.operator === ts.SyntaxKind.MinusMinusToken)) {
      if (!ts.isIdentifier(node.operand)) return unsupported(node.operand)
      this.values.require(node.operand, 'number')
      return {
        kind: 'update', name: this.assignmentTarget(node.operand, scope),
        operator: node.operator === ts.SyntaxKind.PlusPlusToken ? '++' : '--',
        prefix: ts.isPrefixUnaryExpression(node),
      }
    }
    if (ts.isPrefixUnaryExpression(node)) {
      const operator = unaryOperator(node, this.values)
      const operand = this.expression(node.operand, scope)
      return operator === '+' ? operand : { kind: 'unary', operator, operand }
    }
    if (ts.isBinaryExpression(node)) {
      const token = node.operatorToken.kind
      const compound = compoundOperators.get(token)
      if (token === ts.SyntaxKind.EqualsToken || compound !== undefined) return this.assignValue(node, scope, compound)
      if (token === ts.SyntaxKind.CommaToken) {
        return { kind: 'sequence', first: this.expression(node.left, scope), last: this.expression(node.right, scope) }
      }
      if (token === ts.SyntaxKind.QuestionQuestionToken) {
        return this.guard(this.expression(node.left, scope), this.expression(node.right, scope), (left) => left)
      }
      if (token === ts.SyntaxKind.EqualsEqualsEqualsToken || token === ts.SyntaxKind.ExclamationEqualsEqualsToken ||
          token === ts.SyntaxKind.EqualsEqualsToken || token === ts.SyntaxKind.ExclamationEqualsToken) {
        return this.comparison(node, scope)
      }
      const operator = binaryOperator(node, this.values)
      const left = this.expression(node.left, scope)
      const right = this.expression(node.right, scope)
      return this.binary(operator, left, right)
    }
    return unsupported(node)
  }

  private comparison(node: ts.BinaryExpression, scope: Scope): Expression {
    const { left, right, operatorToken } = node
    const token = operatorToken.kind
    const not = token === ts.SyntaxKind.ExclamationEqualsEqualsToken || token === ts.SyntaxKind.ExclamationEqualsToken
    const leftKind = this.values.kind(left)
    const rightKind = this.values.kind(right)
    const lhs = this.expression(left, scope)
    const rhs = this.expression(right, scope)
    let equal: Expression
    if (token === ts.SyntaxKind.EqualsEqualsToken || token === ts.SyntaxKind.ExclamationEqualsToken) {
      if (leftKind === 'null' || leftKind === 'undefined' || rightKind === 'null' || rightKind === 'undefined') {
        const cached = this.bindings.allocate('nullish_match')
        equal = {
          kind: 'sequence', first: { kind: 'assign-value', name: cached, value: this.isNullish(lhs) },
          last: this.binary('&&', this.isNullish(rhs), name(cached)),
        }
      } else return unsupported(operatorToken)
    } else if (leftKind === rightKind && (leftKind === 'string' || leftKind === 'number' || leftKind === 'boolean')) {
      return this.binary(not ? '!==' : '==', lhs, rhs)
    } else {
      equal = this.runtimeCall('strictEqual', [lhs, rhs])
    }
    return not ? { kind: 'unary', operator: '!', operand: equal } : equal
  }

  private isNullish(value: Expression): Expression {
    this.runtime.add('null')
    this.runtime.add('undefined')
    return this.runtimeCall('isNullish', [value])
  }

  private guard(
    receiver: Expression, fallback: Expression, next: (value: Expression) => Expression,
  ): Expression {
    const cached = this.bindings.allocate('receiver')
    return {
      kind: 'sequence', first: { kind: 'assign-value', name: cached, value: receiver },
      last: { kind: 'conditional', test: this.isNullish(name(cached)), yes: fallback, no: next(name(cached)) },
    }
  }

  private chain(node: ts.Expression, scope: Scope, use: (value: Expression) => Expression): Expression {
    if (!ts.isOptionalChain(node)) return use(this.expression(node, scope))
    if (ts.isNonNullExpression(node)) return this.chain(node.expression, scope, use)
    const next = (receiver: Expression) => {
      const access = (value: Expression) => use(ts.isCallExpression(node)
        ? call(value, this.arguments(node, scope)) : this.readMember(node, scope, value))
      return node.questionDotToken ? this.guard(receiver, this.runtimeCall('undefined', []), access) : access(receiver)
    }
    return this.chain(node.expression, scope, next)
  }

  private readMember(
    node: ts.PropertyAccessExpression | ts.ElementAccessExpression, scope: Scope, receiver: Expression,
  ): Expression {
    const kind = this.values.kind(node.expression, ts.isOptionalChain(node))
    if (kind === 'record') {
      const { target, optional } = this.recordField(node, receiver)
      if (!optional) return target
      this.runtime.add('undefined')
      return this.runtimeCall('optionalField', [target.object, target.index])
    }
    if (kind === 'array') {
      if (ts.isElementAccessExpression(node)) {
        this.values.require(node.argumentExpression, 'number')
        return this.runtimeCall('arrayGet', [receiver, this.expression(node.argumentExpression, scope)])
      }
      if (node.name.text === 'length') {
        return call(name('Float'), [{ kind: 'member', object: receiver, property: 'Length' }])
      }
    }
    return unsupported(node)
  }

  private binary(operator: Operator, left: Expression, right: Expression): Expression {
    return operator === '%' ? call(name('Mod'), [left, right]) : { kind: 'binary', operator, left, right }
  }

  private assignmentTarget(node: ts.Identifier, scope: Scope): string {
    const target = this.bindings.identifier(node)
    if (scope.kind === 'local' && this.bindings.isModuleVariable(node)) scope.globals.add(target)
    return target
  }

  private assignValue(node: ts.BinaryExpression, scope: Scope, compound?: ts.SyntaxKind): Expression {
    const { left, right } = node
    const value = this.expression(right, scope)
    this.values.requireValue(right)
    if (compound === undefined) {
      if (ts.isArrayLiteralExpression(left) || ts.isObjectLiteralExpression(left)) {
        return this.unpackAssignment(left, value, scope)
      }
      return this.writeTarget(left, value, scope)
    }
    if (!ts.isIdentifier(left)) return unsupported(left)
    this.values.requireValue(left)
    const target = this.assignmentTarget(left, scope)
    const old = this.bindings.allocate('previous')
    return {
      kind: 'sequence', first: { kind: 'assign-value', name: old, value: name(target) },
      last: {
        kind: 'assign-value', name: target,
        value: this.binary(binaryOperator(node, this.values, compound), name(old), value),
      },
    }
  }

  private writeTarget(node: ts.Expression, value: Expression, scope: Scope): Expression {
    if (ts.isIdentifier(node)) {
      this.values.requireValue(node)
      return { kind: 'assign-value', name: this.assignmentTarget(node, scope), value }
    }
    if (ts.isElementAccessExpression(node) && this.values.kind(node.expression) === 'array') {
      return this.runtimeCall('arraySet', [...this.arrayIndex(node, scope), value])
    }
    if (ts.isElementAccessExpression(node) || ts.isPropertyAccessExpression(node)) {
      this.values.require(node.expression, 'record')
      const { target } = this.recordField(node, this.expression(node.expression, scope))
      return { kind: 'indexed-write', target, value }
    }
    return unsupported(node)
  }

  private unpackBinding(
    node: ts.BindingName, value: Expression, scope: Scope, check = true,
  ): Statement[] {
    const statements: Statement[] = []
    const declare = (name: string, value: Expression) => {
      statements.push({ kind: 'declaration', scope: scope.kind, name, value })
      return name
    }
    unpack(bindingPattern(node), value, {
      ...this.patternOperations(scope),
      cache: (value) => declare(this.bindings.allocate('pattern'), value),
      write: (target, value) => {
        if (!ts.isIdentifier(target)) return unsupported(target)
        if (check) this.values.requireValue(target)
        declare(this.bindings.identifier(target), value)
      },
    })
    return statements
  }

  private unpackAssignment(node: ts.Expression, value: Expression, scope: Scope): Expression {
    const assignments: Expression[] = []
    const cache = (value: Expression) => {
      const name = this.bindings.allocate('pattern')
      assignments.push({ kind: 'assign-value', name, value })
      return name
    }
    const result = name(cache(value))
    unpack(assignmentPattern(node), result, {
      ...this.patternOperations(scope), cache,
      write: (target, value) => { assignments.push(this.writeTarget(target, value, scope)) },
    })
    return assignments.reduceRight<Expression>((last, first) => ({ kind: 'sequence', first, last }), result)
  }

  private patternOperations(scope: Scope) {
    return {
      runtime: (helper: RuntimeFunction, args: Expression[]) => this.runtimeCall(helper, args),
      key: (node: ts.PropertyName) => this.propertyKey(node, scope),
      withDefault: (value: Expression, initializer: ts.Expression): Expression => {
        const cached = this.bindings.allocate('default')
        return {
          kind: 'sequence', first: { kind: 'assign-value', name: cached, value },
          last: {
            kind: 'conditional', test: this.binary('==', name(cached), this.runtimeCall('undefined', [])),
            yes: this.expression(initializer, scope), no: name(cached),
          },
        }
      },
    }
  }

  private call(node: ts.CallExpression, scope: Scope): Expression {
    if (node.questionDotToken) return unsupported(node)
    let identifier: ts.Identifier | undefined
    if (ts.isPropertyAccessExpression(node.expression)) {
      identifier = this.bindings.namespaceMember(node.expression)
      if (!identifier) return this.arrayCall(node, node.expression, scope)
      if (node.expression.questionDotToken) return unsupported(node.expression)
    } else if (ts.isIdentifier(node.expression)) {
      identifier = node.expression
    }
    const builtin = identifier && this.bindings.native(identifier)
    const native = builtin?.kind === 'function' ? builtin.name : undefined
    const target = native ?? (identifier && this.bindings.libraryFunction(identifier))
    const callee = target ? name(target) : this.expression(node.expression, scope)
    if (!native) this.values.require(node.expression, 'callable')
    const result = call(callee, this.arguments(node, scope, native))
    return this.values.kind(node) === 'number' && native ? call(name('Float'), [result]) : result
  }

  private arguments(node: ts.CallExpression, scope: Scope, native?: string): Expression[] {
    const spread = node.arguments.find(ts.isSpreadElement)
    if (spread) {
      if (native) return unsupported(spread)
      return [{ kind: 'spread', value: this.arrayElements(node.arguments, scope) }]
    }
    return node.arguments.map((argument, index) => {
      const value = this.expression(argument, scope)
      this.values.requireValue(argument)
      return native && integerParameter(native, index) && this.values.kind(argument) === 'number'
        ? call(name('Integer'), [value]) : value
    })
  }

  private arrayElements(nodes: readonly ts.Expression[], scope: Scope): Expression {
    const hasSpread = nodes.some(ts.isSpreadElement)
    const parts = nodes.map((element): Expression => {
      if (ts.isOmittedExpression(element)) return unsupported(element)
      if (ts.isSpreadElement(element)) {
        this.values.require(element.expression, 'array')
        return this.runtimeCall('arraySnapshot', [this.expression(element.expression, scope)])
      }
      this.values.requireValue(element)
      const value = this.expression(element, scope)
      return hasSpread ? { kind: 'array', elements: [value] } : value
    })
    return hasSpread ? this.runtimeCall('arrayConcat', parts) : { kind: 'array', elements: parts }
  }

  private reference(node: ts.Identifier): Expression {
    if (this.bindings.isUndefined(node)) return this.runtimeCall('undefined', [])
    const native = this.bindings.native(node)
    if (native?.kind === 'value') {
      const value = name(native.name)
      return this.values.kind(node) === 'number' ? call(name('Float'), [value]) : value
    }
    if (native || this.bindings.libraryFunction(node)) return fail(node, 'Use native functions in direct calls.')
    this.values.requireValue(node)
    return name(this.bindings.identifier(node))
  }

  private arrayIndex(node: ts.ElementAccessExpression, scope: Scope): [Expression, Expression] {
    if (node.questionDotToken) return unsupported(node)
    this.values.require(node.expression, 'array')
    this.values.require(node.argumentExpression, 'number')
    return [this.expression(node.expression, scope), this.expression(node.argumentExpression, scope)]
  }

  private arrayCall(node: ts.CallExpression, member: ts.PropertyAccessExpression, scope: Scope): Expression {
    if (member.questionDotToken) return unsupported(member)
    const method = member.name.text
    this.values.require(member.expression, 'array')
    const receiver = this.expression(member.expression, scope)
    if (method === 'push') {
      const values = node.arguments.map((argument) => {
        this.values.requireValue(argument)
        return this.expression(argument, scope)
      })
      return this.runtimeCall('arrayPush', [receiver, ...values])
    }
    if (method !== 'forEach' && method !== 'map' && method !== 'filter') return unsupported(member.name)
    const [callback] = node.arguments
    if (!callback || node.arguments.length !== 1) {
      return fail(node, `Array ${method} takes one callback.`)
    }
    if (method === 'filter') this.values.requireBooleanCallback(callback)
    this.values.kind(node)
    return this.runtimeCall(arrayCallbacks[method], [receiver, this.callback(callback, scope)])
  }

  private callback(node: ts.Expression, scope: Scope): Expression {
    this.values.require(node, 'callable')
    if (!ts.isArrowFunction(node) && !ts.isFunctionExpression(node)) return this.expression(node, scope)
    if (node.modifiers?.length || ts.isFunctionExpression(node) && node.asteriskToken) return unsupported(node)
    const callback = ts.isFunctionExpression(node) && node.name
      ? this.bindings.identifier(node.name) : this.bindings.allocate('callback')
    scope.callbacks.push(this.function(callback, node, node.body))
    return { kind: 'bind', name: callback }
  }

  private runtimeCall(helper: RuntimeFunction, args: readonly Expression[]): Expression {
    if (helper === 'arrayRest') this.runtime.add('arrayAt')
    if (helper === 'arrayAt' || helper === 'arrayRest' || helper === 'optionalField') this.runtime.add('undefined')
    this.runtime.add(helper)
    return call(name(`ts_runtime_${helper}`), args)
  }

  private record(node: ts.ObjectLiteralExpression, scope: Scope): Expression {
    const fields = node.properties.map((property) => {
      if (!ts.isPropertyAssignment(property) && !ts.isShorthandPropertyAssignment(property)) {
        return unsupported(property)
      }
      const key = this.recordKey(property.name)
      const value = ts.isPropertyAssignment(property) ? property.initializer : property.name
      this.values.requireValue(value)
      return { key: key.value, value: this.expression(value, scope) }
    })
    this.values.require(node, 'record')
    return { kind: 'record', fields }
  }

  private recordField(
    node: ts.PropertyAccessExpression | ts.ElementAccessExpression, receiver: Expression,
  ): { target: IndexedValue; optional: boolean } {
    const field = ts.isPropertyAccessExpression(node) ? node.name : node.argumentExpression
    if (ts.isElementAccessExpression(node) && !ts.isStringLiteral(field)) return unsupported(field)
    const key = this.recordKey(field)
    const optional = this.values.optionalRecordField(node.expression, key.value, field)
    return { target: { kind: 'indexed', object: receiver, index: key }, optional }
  }

  private recordKey(node: ts.Node): { kind: 'string'; value: string } {
    if (!ts.isIdentifier(node) && !ts.isStringLiteral(node)) return unsupported(node)
    if (node.text === '__proto__' || /[\u0000\p{Surrogate}]/u.test(node.text)) {
      return fail(node, 'This name cannot be used as a record field.')
    }
    return { kind: 'string', value: node.text }
  }

  private propertyKey(node: ts.PropertyName, scope: Scope): Expression {
    return ts.isComputedPropertyName(node) ? this.expression(node.expression, scope) : this.recordKey(node)
  }

  private arrayLoop(node: ts.ForOfStatement, scope: Scope): Statement {
    const binding = node.initializer
    if (node.awaitModifier || !ts.isVariableDeclarationList(binding) ||
        binding.flags & ts.NodeFlags.Using || !(binding.flags & (ts.NodeFlags.Const | ts.NodeFlags.Let))) {
      return unsupported(binding)
    }
    const [declaration] = binding.declarations
    if (!declaration) return unsupported(binding)
    this.values.require(node.expression, 'array')
    const identifier = ts.isIdentifier(declaration.name) ? declaration.name : undefined
    const itemName = identifier ? this.bindings.identifier(identifier) : this.bindings.allocate('item')
    if (identifier) this.values.requireValue(identifier)
    return {
      kind: 'array-loop', scope: scope.kind, items: this.expression(node.expression, scope),
      arrayName: this.bindings.allocate('loop_items'), indexName: this.bindings.allocate('loop_index'),
      itemName, body: [
        ...(identifier ? [] : this.unpackBinding(declaration.name, name(itemName), scope)),
        ...this.branch(node.statement, scope),
      ],
    }
  }

  private stringValue(node: ts.Node & { text: string }): Expression {
    if (/[\u0000\p{Surrogate}]/u.test(node.text)) return fail(node, 'This string cannot be represented in AHK source.')
    return { kind: 'string', value: node.text }
  }

  private template(node: ts.TemplateExpression, scope: Scope): Expression {
    let value = this.stringValue(node.head)
    for (const span of node.templateSpans) {
      this.values.require(span.expression, 'string')
      value = { kind: 'binary', operator: '.', left: value, right: this.expression(span.expression, scope) }
      if (span.literal.text) {
        value = { kind: 'binary', operator: '.', left: value, right: this.stringValue(span.literal) }
      }
    }
    return value
  }
}
