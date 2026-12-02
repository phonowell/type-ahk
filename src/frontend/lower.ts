import ts from 'typescript'
import { call, name } from '../ahk.js'
import type { Expression, FunctionDeclaration, IndexedValue, RuntimeFunction, Statement } from '../ahk.js'
import { Bindings, integerParameter } from './bindings.js'
import { fail, sourcePosition, unsupported } from './diagnostic.js'
import { binaryOperator, isAssignment, unaryOperator } from './operators.js'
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
      const { flags, declarations } = node.declarationList
      if (flags & ts.NodeFlags.Using || !(flags & (ts.NodeFlags.Let | ts.NodeFlags.Const))) {
        return unsupported(node.declarationList)
      }
      return declarations.map((declaration) => {
        const { name, initializer } = declaration
        if (!ts.isIdentifier(name) || !initializer) return unsupported(declaration)
        const value = this.expression(initializer, scope)
        this.values.requireValue(initializer)
        this.values.requireValue(name)
        return { kind: 'declaration', scope: scope.kind, name: this.bindings.identifier(name), value, source: sourcePosition(node) }
      })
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

    if (ts.isExpressionStatement(node)) {
      const expression = node.expression
      if (isAssignment(expression)) {
        if (ts.isPropertyAccessExpression(expression.left) ||
            (ts.isElementAccessExpression(expression.left) && this.values.kind(expression.left.expression) === 'record')) {
          const target = this.recordField(expression.left, scope)
          this.values.requireValue(expression.right)
          return [{ kind: 'indexed-assignment', target, value: this.expression(expression.right, scope) }]
        }
        if (ts.isElementAccessExpression(expression.left)) {
          this.values.requireValue(expression.right)
          return [{
            kind: 'expression',
            expression: this.runtimeCall('arraySet', [
              ...this.arrayIndex(expression.left, scope), this.expression(expression.right, scope),
            ]),
          }]
        }
        if (!ts.isIdentifier(expression.left)) return unsupported(expression.left)
        const value = this.expression(expression.right, scope)
        this.values.requireValue(expression.left)
        this.values.requireValue(expression.right)
        const name = this.bindings.identifier(expression.left)
        if (scope.kind === 'local' && this.bindings.isModuleVariable(expression.left)) scope.globals.add(name)
        return [{ kind: 'assignment', name, value }]
      }
      if (!ts.isCallExpression(expression)) return unsupported(expression)
      return [{ kind: 'expression', expression: this.expression(expression, scope) }]
    }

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
    if (ts.isForOfStatement(node)) return [this.arrayLoop(node, scope)]
    if (ts.isBreakStatement(node) || ts.isContinueStatement(node)) {
      if (node.label) return unsupported(node.label)
      return [{ kind: ts.isBreakStatement(node) ? 'break' : 'continue' }]
    }

    return unsupported(node)
  }

  private branch(node: ts.Statement, scope: Scope): Statement[] {
    return ts.isBlock(node) ? this.statements(node.statements, scope) : this.statement(node, scope)
  }

  private function(
    name: string, node: ts.FunctionDeclaration | ts.ArrowFunction, body: ts.ConciseBody, anchor?: string,
  ): FunctionDeclaration {
    const scope: Scope = { kind: 'local', callbacks: [], globals: new Set() }
    const parameters = node.parameters.map((parameter) => {
      if (!ts.isIdentifier(parameter.name) || parameter.dotDotDotToken ||
          parameter.questionToken || parameter.initializer || parameter.name.text === 'this') {
        return unsupported(parameter)
      }
      this.values.requireValue(parameter.name)
      return this.bindings.identifier(parameter.name)
    })

    const statements: Statement[] = ts.isBlock(body)
      ? this.statements(body.statements, scope)
      : [{ kind: 'return', value: this.expression(body, scope), source: sourcePosition(body) }]

    // An AHK nested function needs a capture to get a fresh identity per outer call.
    if (anchor) statements.unshift({ kind: 'assignment', name: anchor, value: { kind: 'name', text: anchor } })
    if (scope.closureAnchor) statements.unshift({
      kind: 'declaration', scope: 'local', name: scope.closureAnchor, value: { kind: 'boolean', value: false },
    })
    return {
      kind: 'function', name, parameters, globals: [...scope.globals], body: [...scope.callbacks, ...statements],
      source: sourcePosition(node),
    }
  }

  private expression(node: ts.Expression, scope: Scope): Expression {
    if (ts.isParenthesizedExpression(node)) return this.expression(node.expression, scope)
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
      return { kind: 'array', elements: node.elements.map((element) => {
        if (ts.isSpreadElement(element) || ts.isOmittedExpression(element)) return unsupported(element)
        this.values.requireValue(element)
        return this.expression(element, scope)
      }) }
    }
    if (ts.isObjectLiteralExpression(node)) return this.record(node, scope)
    if (ts.isElementAccessExpression(node)) {
      if (this.values.kind(node.expression) === 'record') return this.recordField(node, scope)
      return this.runtimeCall('arrayGet', this.arrayIndex(node, scope))
    }
    if (ts.isPropertyAccessExpression(node)) {
      const member = this.bindings.namespaceMember(node)
      if (member && !node.questionDotToken) return this.reference(member)
      if (this.values.kind(node.expression) === 'record') return this.recordField(node, scope)
      if (node.questionDotToken || node.name.text !== 'length') return unsupported(node)
      this.values.require(node.expression, 'array')
      return call(name('Float'), [{ kind: 'member', object: this.expression(node.expression, scope), property: 'Length' }])
    }
    if (ts.isIdentifier(node)) return this.reference(node)
    if (ts.isCallExpression(node)) return this.call(node, scope)
    if (ts.isPrefixUnaryExpression(node)) {
      const operator = unaryOperator(node, this.values)
      const operand = this.expression(node.operand, scope)
      return operator === '+' ? operand : { kind: 'unary', operator, operand }
    }
    if (ts.isBinaryExpression(node)) {
      const operator = binaryOperator(node, this.values)
      const left = this.expression(node.left, scope)
      const right = this.expression(node.right, scope)
      return { kind: 'binary', operator, left, right }
    }
    return unsupported(node)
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
    const args = node.arguments.map((argument, index) => {
      if (ts.isArrowFunction(argument) &&
          ((native === 'SetTimer' && index === 0) || (native === 'Hotkey' && index === 1))) {
        return this.callback(argument, scope)
      }
      const value = this.expression(argument, scope)
      this.values.requireValue(argument)
      return native && integerParameter(native, index) && this.values.kind(argument) === 'number'
        ? call(name('Integer'), [value]) : value
    })
    const result = call(callee, args)
    return this.values.kind(node) === 'number' && native ? call(name('Float'), [result]) : result
  }

  private reference(node: ts.Identifier): Expression {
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
    if (!ts.isArrowFunction(node)) return this.expression(node, scope)
    if (node.modifiers?.length) return unsupported(node)
    const callback = this.bindings.allocate('callback')
    scope.callbacks.push(this.function(callback, node, node.body))
    return { kind: 'bind', name: callback }
  }

  private runtimeCall(helper: RuntimeFunction, args: readonly Expression[]): Expression {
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

  private recordField(node: ts.PropertyAccessExpression | ts.ElementAccessExpression, scope: Scope): IndexedValue {
    if (node.questionDotToken) return unsupported(node)
    const field = ts.isPropertyAccessExpression(node) ? node.name : node.argumentExpression
    if (ts.isElementAccessExpression(node) && !ts.isStringLiteral(field)) return unsupported(field)
    const key = this.recordKey(field)
    this.values.requireRecordField(node.expression, key.value, field)
    return { kind: 'indexed', object: this.expression(node.expression, scope), index: key }
  }

  private recordKey(node: ts.Node): { kind: 'string'; value: string } {
    if (!ts.isIdentifier(node) && !ts.isStringLiteral(node)) return unsupported(node)
    if (node.text === '__proto__' || /[\u0000\p{Surrogate}]/u.test(node.text)) {
      return fail(node, 'This name cannot be used as a record field.')
    }
    return { kind: 'string', value: node.text }
  }

  private arrayLoop(node: ts.ForOfStatement, scope: Scope): Statement {
    const binding = node.initializer
    if (node.awaitModifier || !ts.isVariableDeclarationList(binding) ||
        binding.flags & ts.NodeFlags.Using || !(binding.flags & (ts.NodeFlags.Const | ts.NodeFlags.Let))) {
      return unsupported(binding)
    }
    const [declaration] = binding.declarations
    if (!declaration || !ts.isIdentifier(declaration.name)) return unsupported(binding)
    this.values.require(node.expression, 'array')
    this.values.requireValue(declaration.name)
    return {
      kind: 'array-loop', scope: scope.kind, items: this.expression(node.expression, scope),
      arrayName: this.bindings.allocate('loop_items'), indexName: this.bindings.allocate('loop_index'),
      itemName: this.bindings.identifier(declaration.name), body: this.branch(node.statement, scope),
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
