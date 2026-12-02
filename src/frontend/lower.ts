import ts from 'typescript'
import { call, name } from '../ahk.js'
import type { Expression, FunctionDeclaration, Statement } from '../ahk.js'
import { Bindings, integerParameter } from './bindings.js'
import { fail, unsupported } from './diagnostic.js'
import { binaryOperator, isAssignment, unaryOperator } from './operators.js'
import { Values } from './values.js'

interface Scope {
  kind: 'global' | 'local'
  callbacks: FunctionDeclaration[]
  globals: Set<string>
  closureAnchor?: string
}

export class Lowering {
  private readonly bindings: Bindings
  private readonly values: Values

  constructor(checker: ts.TypeChecker, libraryFunctions: ReadonlyMap<ts.Symbol, string>) {
    this.bindings = new Bindings(checker, libraryFunctions)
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
    if (ts.isImportDeclaration(node) || ts.isInterfaceDeclaration(node) ||
        ts.isTypeAliasDeclaration(node) || ts.isEmptyStatement(node)) return []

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
        return { kind: 'declaration', scope: scope.kind, name: this.bindings.identifier(name), value }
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
      : [{ kind: 'return', value: this.expression(body, scope) }]

    // An AHK nested function needs a capture to get a fresh identity per outer call.
    if (anchor) statements.unshift({ kind: 'assignment', name: anchor, value: { kind: 'name', text: anchor } })
    if (scope.closureAnchor) statements.unshift({
      kind: 'declaration', scope: 'local', name: scope.closureAnchor, value: { kind: 'boolean', value: false },
    })
    return { kind: 'function', name, parameters, globals: [...scope.globals], body: [...scope.callbacks, ...statements] }
  }

  private expression(node: ts.Expression, scope: Scope): Expression {
    if (ts.isParenthesizedExpression(node)) return this.expression(node.expression, scope)
    if (ts.isStringLiteral(node)) {
      if (/[\u0000\p{Surrogate}]/u.test(node.text)) return fail(node, 'This string cannot be represented in AHK source.')
      return { kind: 'string', value: node.text }
    }
    if (ts.isNumericLiteral(node)) {
      const value = Number(node.text)
      if (!Number.isFinite(value)) return fail(node, 'Only finite numeric literals are supported.')
      return { kind: 'number', value }
    }
    if (node.kind === ts.SyntaxKind.TrueKeyword || node.kind === ts.SyntaxKind.FalseKeyword) {
      return { kind: 'boolean', value: node.kind === ts.SyntaxKind.TrueKeyword }
    }
    if (ts.isIdentifier(node)) {
      if (this.bindings.native(node) || this.bindings.libraryFunction(node)) {
        return fail(node, 'Use native functions in direct calls.')
      }
      this.values.requireValue(node)
      return name(this.bindings.identifier(node))
    }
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
    const identifier = ts.isIdentifier(node.expression) ? node.expression : undefined
    const native = identifier && this.bindings.native(identifier)
    const target = native ?? (identifier && this.bindings.libraryFunction(identifier))
    const callee = target ? name(target) : this.expression(node.expression, scope)
    if (!native) this.values.require(node.expression, 'callable')
    const args = node.arguments.map((argument, index) => {
      if (ts.isArrowFunction(argument) &&
          ((native === 'SetTimer' && index === 0) || (native === 'Hotkey' && index === 1))) {
        if (argument.modifiers?.length) return unsupported(argument)
        const callback = this.bindings.allocate('callback')
        scope.callbacks.push(this.function(callback, argument, argument.body))
        return { kind: 'bind', name: callback } satisfies Expression
      }
      const value = this.expression(argument, scope)
      this.values.requireValue(argument)
      return native && integerParameter(native, index) ? call(name('Integer'), [value]) : value
    })
    this.values.kind(node)
    return call(callee, args)
  }
}
