import { arrayRangePrefix } from './array-range.js'
import { scalarLoop } from './scalar-loop.js'
import { lowerFinally } from './finally.js'
import ts from 'typescript'
import { call, member, name } from '../../ahk.js'
import type { Expression, Statement } from '../../ahk.js'
import { hasModifier } from '../classes.js'
import { jumpDestination, labeledIteration } from '../control.js'
import { sourcePosition, unsupported } from '../diagnostic.js'
import { varDeclarations } from '../hoist.js'
import type { Scope, LoweringContext } from './context.js'
import { isBlockFunction, needsReceiver } from './function-syntax.js'

function isScalarLoopExpression(value: Expression, counter: string): boolean {
  switch (value.kind) {
    case 'name': return value.text.startsWith('ts_')
    case 'number':
    case 'boolean': return true
    case 'unary': return isScalarLoopExpression(value.operand, counter)
    case 'group': return isScalarLoopExpression(value.value, counter)
    case 'binary': return isScalarLoopExpression(value.left, counter) && isScalarLoopExpression(value.right, counter)
    case 'assign-value': return value.name !== counter && value.name.startsWith('ts_') &&
      isScalarLoopExpression(value.value, counter)
    case 'sequence': return isScalarLoopExpression(value.first, counter) && isScalarLoopExpression(value.last, counter)
    default: return false
  }
}

function canUseNativeLoop(body: readonly Statement[], counter: string): boolean {
  return body.every((statement) => {
    switch (statement.kind) {
      case 'declaration': return statement.name !== counter && (!statement.value || isScalarLoopExpression(statement.value, counter))
      case 'assignment': return statement.name !== counter && statement.name.startsWith('ts_') &&
        isScalarLoopExpression(statement.value, counter)
      case 'if': return isScalarLoopExpression(statement.test, counter) && canUseNativeLoop(statement.then, counter) &&
        (!statement.otherwise || canUseNativeLoop(statement.otherwise, counter))
      case 'while': return isScalarLoopExpression(statement.test, counter) && canUseNativeLoop(statement.body, counter)
      case 'break':
      case 'continue': return true
      default: return false
    }
  })
}

export class StatementLowering {
  constructor(private readonly context: Pick<LoweringContext,
    'assignments' | 'bindings' | 'calls' | 'classes' | 'expressions' | 'functions' | 'records' |
    'runtime' | 'runtimeCall' | 'suspension' | 'values' | 'numericUpdates'
  >) {}

  private readonly emittedEnums = new Set<string>()

  initializeBinding(binding: string, value: Expression, scope: Scope): Statement {
    if (scope.module?.bindings.has(binding)) {
      scope.globals.add(binding)
      return { kind: 'assignment', name: binding, value }
    }
    if (scope.sharedBindings?.has(binding)) return { kind: 'assignment', name: binding, value }
    // A continuation can own a declaration whose lexical block is at script level.
    if (scope.kind === 'local') this.context.bindings.recordLocalInitializer(binding)
    return { kind: 'declaration', scope: scope.kind, name: binding, value }
  }

  lowerList(nodes: readonly ts.Statement[], scope: Scope): Statement[] {
    const body: Statement[] = []
    for (const [index, node] of nodes.entries()) {
      if (ts.isVariableStatement(node) && node.declarationList.flags & ts.NodeFlags.Using) {
        if ((node.declarationList.flags & ts.NodeFlags.AwaitUsing) === ts.NodeFlags.AwaitUsing) return unsupported(node)
        const resources = node.declarationList.declarations.map((declaration) => {
          if (!ts.isIdentifier(declaration.name) || !declaration.initializer) return unsupported(declaration)
          return {
            binding: this.context.bindings.identifier(declaration.name),
            value: this.context.expressions.lower(declaration.initializer, scope),
            source: sourcePosition(declaration),
          }
        })
        const rest = this.lowerList(nodes.slice(index + 1), scope)
        return [...body, ...resources.reduceRight((body, resource) => this.usingResource(resource, body, scope), rest)]
      }
      body.push(...this.lower(node, scope))
    }
    return body
  }

  private usingResource(
    resource: { binding: string; value: Expression; source: ReturnType<typeof sourcePosition> },
    body: Statement[], scope: Scope,
  ): Statement[] {
    this.context.runtime.add('dispose')
    const failed = this.context.bindings.allocate('disposal_failed')
    const problem = this.context.bindings.allocate('disposal_error')
    const error = this.context.bindings.allocate('disposal_caught')
    const { binding, value, source } = resource
    return [
      { kind: 'declaration', scope: scope.kind, name: binding, value: call(name('ts_runtime_disposable'), [value]), source },
      { kind: 'declaration', scope: scope.kind, name: failed, value: { kind: 'boolean', value: false } },
      { kind: 'declaration', scope: scope.kind, name: problem, value: { kind: 'boolean', value: false } },
      {
        kind: 'try', body,
        catch: { binding: error, body: [
          { kind: 'assignment', name: failed, value: { kind: 'boolean', value: true } },
          { kind: 'assignment', name: problem, value: name(error) },
          { kind: 'throw', value: name(error) },
        ] },
        finally: [{
          kind: 'expression', expression: call(name('ts_runtime_dispose'), [name(binding), name(failed), name(problem)]), source,
        }],
      },
    ]
  }

  lower(node: ts.Statement, scope: Scope): Statement[] {
    return this.lowerStatement(node, scope).map((statement) =>
      statement.source ? statement : { ...statement, source: sourcePosition(node) })
  }

  private lowerStatement(node: ts.Statement, scope: Scope): Statement[] {
    if (ts.isImportDeclaration(node) || ts.isInterfaceDeclaration(node) ||
        ts.isTypeAliasDeclaration(node) || ts.isEmptyStatement(node)) return []
    if (ts.isImportEqualsDeclaration(node)) {
      return ts.isExternalModuleReference(node.moduleReference) ? unsupported(node.moduleReference) : []
    }
    if (ts.isWithStatement(node) && this.context.bindings.isScriptFile(node.getSourceFile()) &&
        (ts.isEmptyStatement(node.statement) || ts.isBlock(node.statement) && !node.statement.statements.length)) {
      this.context.runtime.add('scriptGlobal')
      return [{ kind: 'expression', expression: call(name('ts_runtime_emptyWith'), [
        this.context.expressions.lower(node.expression, scope),
      ]) }]
    }
    if (ts.isDebuggerStatement(node)) {
      return [{ kind: 'expression', expression: call(name('OutputDebug'), [{ kind: 'string', value: 'type-ahk debugger statement' }]) }]
    }
    if (ts.isExportDeclaration(node)) return []
    if (ts.isExportAssignment(node)) {
      if (node.isExportEquals) return unsupported(node)
      return [this.initializeBinding(this.context.bindings.defaultExport(node), this.context.expressions.lower(node.expression, scope), scope)]
    }
    if (ts.isBlock(node)) return this.lowerList(node.statements, scope)
    if (ts.isClassDeclaration(node)) {
      if (hasModifier(node, ts.SyntaxKind.DeclareKeyword)) return []
      if (this.context.classes.nativeClass(node)) return this.context.classes.classDeclaration(node, scope)
      return [this.initializeBinding(this.context.classes.classBinding(node), this.context.classes.runtimeClass(node, scope), scope)]
    }
    if (ts.isEnumDeclaration(node)) return this.enumDeclaration(node, scope)
    if (ts.isModuleDeclaration(node)) {
      if (hasModifier(node, ts.SyntaxKind.DeclareKeyword)) return []
      if (!ts.isIdentifier(node.name)) return unsupported(node.name)
      if (!node.body) return []
      if (ts.isModuleBlock(node.body)) return this.lowerList(node.body.statements, scope)
      return ts.isModuleDeclaration(node.body) ? this.lower(node.body, scope) : unsupported(node.body)
    }

    if (ts.isVariableStatement(node)) {
      if (hasModifier(node, ts.SyntaxKind.DeclareKeyword)) return []
      if (node.modifiers?.some((modifier) => modifier.kind !== ts.SyntaxKind.ExportKeyword)) {
        return unsupported(node)
      }
      return this.declarations(node.declarationList, scope)
    }

    if (ts.isFunctionDeclaration(node)) {
      return this.context.bindings.scriptFunction(node) ? [] : this.functionDeclaration(node, scope)
    }

    if (ts.isExpressionStatement(node)) {
      const expression = node.expression
      if (scope.afterSuper && ts.isCallExpression(expression) && expression.expression.kind === ts.SyntaxKind.SuperKeyword) {
        return [{
          kind: 'expression', expression: call(this.context.classes.superConstructor(scope), this.context.calls.arguments(expression, scope)),
        }, ...scope.afterSuper()]
      }
      return [this.effect(expression, scope)]
    }

    if (ts.isReturnStatement(node)) {
      if (scope.asyncResult || scope.generator || scope.syncContinuation) {
        return this.context.suspension.suspensionReturn(scope, node.expression ? this.context.expressions.lower(node.expression, scope) : undefined)
      }
      return [node.expression
        ? { kind: 'return', value: this.context.expressions.lower(node.expression, scope) }
        : { kind: 'return', value: this.context.runtimeCall('undefined', []) }]
    }

    if (ts.isIfStatement(node)) {
      const test = this.context.expressions.truthy(node.expression, scope)
      return [{
        kind: 'if',
        test,
        then: this.branch(node.thenStatement, scope),
        ...(node.elseStatement ? { otherwise: this.branch(node.elseStatement, scope) } : {}),
      }]
    }

    if (ts.isWhileStatement(node)) {
      return [{
        kind: 'while', test: this.context.expressions.truthy(node.expression, scope), body: this.branch(node.statement, scope),
      }]
    }
    if (ts.isDoStatement(node)) {
      const exit = this.exitUnless(this.context.expressions.truthy(node.expression, scope), node.expression)
      return this.loopWithPrologue([exit], [], this.branch(node.statement, scope), scope)
    }
    if (ts.isForStatement(node)) {
      const { initializer, condition, incrementor, statement } = node
      const init = !initializer ? [] : ts.isVariableDeclarationList(initializer)
        ? this.declarations(initializer, scope) : [this.effect(initializer, scope)]
      const test: Expression = condition ? this.context.expressions.truthy(condition, scope) : { kind: 'boolean', value: true }
      const next = incrementor ? [this.effect(incrementor, scope)] : []
      const body = this.branch(statement, scope)
      const copy = this.typedCopy(node, scope)
      if (copy) return [...init, copy]
      const counted = this.countedLoop(node, body, scope)
      if (counted) return [counted]
      if (!incrementor || !this.continuesLoop(statement, node)) {
        const prefix = scope.suspensionSites ? [] : arrayRangePrefix(node, this.context.bindings)
        if (prefix.length) this.context.runtime.add('arraySet')
        return [...init, { kind: 'while', test, body: [...prefix, ...body, ...next],
          ...(condition && { source: sourcePosition(condition) }) }]
      }
      if (!scope.suspensionSites) init.push(...scalarLoop(node, this.context.bindings))
      return [...init, ...this.loopWithPrologue(next, condition ? [this.exitUnless(test, condition)] : [], body, scope)]
    }
    if (ts.isForOfStatement(node)) {
      const kind = this.context.values.kind(node.expression)
      if (kind !== 'array' && kind !== 'string') {
        return this.iteratorLoop(node, scope)
      }
      return [this.arrayLoop(node, scope)]
    }
    if (ts.isForInStatement(node)) return this.forInLoop(node, scope)
    if (ts.isBreakStatement(node) || ts.isContinueStatement(node)) {
      const { target, depth } = jumpDestination(node)
      const destination = scope.suspensionJumps?.get(target)
      const isBreak = ts.isBreakStatement(node)
      const jump = isBreak ? destination?.after : destination?.next
      return jump ? this.context.suspension.leaveRegion(this.context.suspension.continuation(jump.callback), scope.cleanup, jump.cleanup)
        : [{ kind: isBreak ? 'break' : 'continue', depth }]
    }
    if (ts.isLabeledStatement(node)) {
      const body = this.branch(node.statement, scope)
      return labeledIteration(node) ? body : [{ kind: 'once', body }]
    }
    if (ts.isSwitchStatement(node)) return this.switchStatement(node, scope)
    if (ts.isThrowStatement(node)) {
      const operand = node.expression
      if (ts.isIdentifier(operand) && this.context.bindings.isCatchBinding(operand)) {
        return [{ kind: 'throw', value: name(this.context.bindings.identifier(operand)) }]
      }
      return [{ kind: 'throw', value: this.context.expressions.lower(operand, scope) }]
    }
    if (ts.isTryStatement(node)) {
      const clause = node.catchClause
      const binding = clause?.variableDeclaration?.name
      const catchTarget = !binding ? undefined : ts.isIdentifier(binding)
        ? this.context.bindings.identifier(binding) : this.context.bindings.allocate('caught')
      const prepare = binding && catchTarget && !ts.isIdentifier(binding)
        ? this.context.assignments.unpackBinding(binding, name(catchTarget), scope) : []
      return lowerFinally({
        kind: 'try', body: this.branch(node.tryBlock, scope),
        ...(clause && { catch: {
          ...(catchTarget && { binding: catchTarget }),
          body: [...prepare, ...this.branch(clause.block, scope)],
        } }),
        ...(node.finallyBlock && { finally: this.branch(node.finallyBlock, scope) }),
      }, scope.kind, hint => this.context.bindings.allocate(hint))
    }

    return unsupported(node)
  }

  private switchStatement(node: ts.SwitchStatement, scope: Scope): Statement[] {
    const discriminant = this.context.bindings.allocate('switch_value')
    const selected = this.context.bindings.allocate('switch_start')
    const number = (value: number): Expression => ({ kind: 'number', value })
    const clauses = node.caseBlock.clauses
    const tests: Statement[] = []
    let fallback = clauses.length + 1
    for (const [index, clause] of clauses.entries()) {
      if (!ts.isCaseClause(clause)) {
        fallback = index + 1
        continue
      }
      const noMatch = this.context.expressions.binary('==', name(selected), number(0))
      const equals = this.context.runtimeCall('strictEqual', [name(discriminant), this.context.expressions.lower(clause.expression, scope)])
      tests.push({
        kind: 'if', test: this.context.expressions.binary('&&', noMatch, equals),
        then: [{ kind: 'assignment', name: selected, value: number(index + 1) }],
        source: sourcePosition(clause),
      })
    }
    return [
      { kind: 'declaration', scope: scope.kind, name: discriminant, value: this.context.expressions.lower(node.expression, scope) },
      { kind: 'declaration', scope: scope.kind, name: selected, value: number(0) },
      ...tests,
      {
        kind: 'if', test: this.context.expressions.binary('==', name(selected), number(0)),
        then: [{ kind: 'assignment', name: selected, value: number(fallback) }],
      },
      { kind: 'once', body: clauses.map((clause, index) => ({
        kind: 'if', test: this.context.expressions.binary('<=', name(selected), number(index + 1)),
        then: this.lowerList(clause.statements, scope), source: sourcePosition(clause),
      })) },
    ]
  }

  private declarations(list: ts.VariableDeclarationList, scope: Scope): Statement[] {
    const { flags, declarations } = list
    if (flags & ts.NodeFlags.Using) return unsupported(list)
    return declarations.flatMap((declaration) => this.variableDeclaration(declaration, flags, scope))
  }

  variableDeclaration(declaration: ts.VariableDeclaration, flags: ts.NodeFlags, scope: Scope): Statement[] {
    const { name, initializer } = declaration
    if (!(flags & ts.NodeFlags.BlockScoped)) {
      return initializer ? this.bindVar(name, this.context.expressions.lower(initializer, scope), scope) : []
    }
    const value = initializer ? this.context.expressions.lower(initializer, scope) : this.context.runtimeCall('undefined', [])
    return this.context.assignments.unpackBinding(name, value, scope)
  }

  hoistVars(node: ts.Node, scope: Scope): Statement[] {
    const names = new Set(varDeclarations(node).filter((node) =>
      !this.context.bindings.isScriptBinding(node) && !this.context.bindings.isParameter(node) &&
      !ts.isFunctionDeclaration(this.context.bindings.symbol(node).valueDeclaration ?? node))
      .map((node) => this.context.bindings.identifier(node)))
    return [...names].map((name) => ({
      kind: 'declaration', scope: scope.kind, name, value: this.context.runtimeCall('undefined', []),
    }))
  }

  bindVar(node: ts.BindingName, value: Expression, scope: Scope): Statement[] {
    return this.context.assignments.lowerBindingPattern(node, value, scope, (target, value) => {
      target = this.context.bindings.varInitializerTarget(target)
      if (this.context.bindings.isScriptBinding(target)) {
        return { kind: 'expression', expression: this.context.expressions.scriptAccess(target, 'Write', [value]) }
      }
      const name = this.context.bindings.identifier(target)
      if (scope.module?.bindings.has(name)) scope.globals.add(name)
      return { kind: 'assignment', name, value }
    })
  }

  functionDeclaration(node: ts.FunctionDeclaration, scope: Scope): Statement[] {
    if (!node.body) return []
    if (node.modifiers?.some((modifier) => modifier.kind !== ts.SyntaxKind.AsyncKeyword && modifier.kind !== ts.SyntaxKind.ExportKeyword &&
          modifier.kind !== ts.SyntaxKind.DefaultKeyword)) return unsupported(node)
    const moduleLevel = ts.isSourceFile(node.parent) || ts.isModuleBlock(node.parent)
    const anchor = scope.kind === 'local' && (!scope.module || !moduleLevel)
      ? scope.closureAnchor ??= this.context.bindings.allocate('closure')
      : undefined
    const binding = node.name ? this.context.bindings.identifier(node.name) : this.context.bindings.defaultExport(node)
    const mutable = this.context.bindings.isMutableFunction(node)
    const label = mutable ? this.context.bindings.allocate('implementation') : binding
    const declarations = needsReceiver(node)
      ? this.context.functions.receiverDeclarations(label, node, node.body, anchor)
      : [this.context.functions.lower(label, node, node.body, { ...(anchor && { anchor }) })]
    if (mutable && !moduleLevel) {
      ;(scope.functionCells ??= []).push({ kind: 'declaration', scope: 'local', name: binding,
        value: this.context.functions.declarationReference(node, label) })
    } else if (mutable) {
      const cell: Statement = { kind: 'declaration', scope: 'global', name: binding,
        value: this.context.functions.declarationReference(node, label) }
      if (scope.module) scope.module.declarations.push(cell)
      else (scope.functionCells ??= []).push(cell)
    }
    if (!scope.module && !isBlockFunction(node)) return declarations
    if (scope.module && moduleLevel) scope.module.declarations.push(...declarations)
    else scope.callbacks.push(...declarations)
    return []
  }

  private effect(node: ts.Expression, scope: Scope): Statement {
    const bare = this.context.assignments.unwrapAssignmentTarget(node)
    const value = (ts.isPostfixUnaryExpression(bare) || ts.isPrefixUnaryExpression(bare)) &&
        (bare.operator === ts.SyntaxKind.PlusPlusToken || bare.operator === ts.SyntaxKind.MinusMinusToken)
      ? this.context.assignments.updateValue(bare, scope, true) : this.context.expressions.lower(node, scope)
    return this.expressionEffect(node, value, scope)
  }

  private continuesLoop(node: ts.Node, loop: ts.ForStatement): boolean {
    if (ts.isFunctionLike(node)) return false
    if (ts.isContinueStatement(node)) return jumpDestination(node).target === loop
    return ts.forEachChild(node, (child) => this.continuesLoop(child, loop) || undefined) ?? false
  }

  private typedCopy(node: ts.ForStatement, scope: Scope): Statement | undefined {
    const { initializer, condition, incrementor, statement } = node
    if (scope.suspensionSites || !initializer || !ts.isVariableDeclarationList(initializer) ||
        initializer.declarations.length !== 1 || !condition || !ts.isBinaryExpression(condition) ||
        condition.operatorToken.kind !== ts.SyntaxKind.LessThanToken || !ts.isPropertyAccessExpression(condition.right) ||
        condition.right.name.text !== 'length' || !incrementor ||
        !(ts.isPrefixUnaryExpression(incrementor) || ts.isPostfixUnaryExpression(incrementor)) ||
        incrementor.operator !== ts.SyntaxKind.PlusPlusToken) return
    const decl = initializer.declarations[0]!
    const bindings = this.context.bindings
    if (initializer.flags & ts.NodeFlags.Const || !ts.isIdentifier(decl.name) || bindings.isScriptReference(decl.name) || !decl.initializer ||
        !ts.isNumericLiteral(decl.initializer) || Number(decl.initializer.text) !== 0) return
    const body = ts.isBlock(statement) && statement.statements.length === 1 ? statement.statements[0]! : statement
    if (!ts.isExpressionStatement(body) || !ts.isBinaryExpression(body.expression) ||
        body.expression.operatorToken.kind !== ts.SyntaxKind.EqualsToken) return
    const { left, right } = body.expression
    if (!ts.isElementAccessExpression(left) || !ts.isElementAccessExpression(right) ||
        !ts.isIdentifier(left.expression) || !ts.isIdentifier(right.expression) ||
        !ts.isIdentifier(condition.right.expression) || bindings.symbol(condition.right.expression) !== bindings.symbol(right.expression) ||
        [left.expression, right.expression].some(view => {
          const declaration = bindings.symbol(view).valueDeclaration
          return bindings.isScriptReference(view) || this.context.values.kind(view) !== 'byte-array' ||
            !declaration || !ts.isVariableDeclaration(declaration) || !declaration.initializer ||
            !ts.isNewExpression(declaration.initializer) || declaration.parent.parent.parent !== node.parent ||
            declaration.end > node.pos
        })) return
    const counter = bindings.symbol(decl.name)
    if (![condition.left, incrementor.operand, left.argumentExpression, right.argumentExpression]
        .every(index => ts.isIdentifier(index) && bindings.symbol(index) === counter)) return
    this.context.runtime.add('byteArray')
    return { kind: 'assignment', name: bindings.identifier(decl.name), value: call(name('ts_runtime_copyElements'),
      [this.context.expressions.lower(right.expression, scope), this.context.expressions.lower(left.expression, scope)]) }
  }

  private countedLoop(node: ts.ForStatement, body: readonly Statement[], scope: Scope): Statement | undefined {
    const { initializer, condition, incrementor } = node
    if (scope.suspensionSites || !initializer || !ts.isVariableDeclarationList(initializer) ||
        !(initializer.flags & ts.NodeFlags.Let) || initializer.declarations.length !== 1 ||
        !condition || !ts.isBinaryExpression(condition) || condition.operatorToken.kind !== ts.SyntaxKind.LessThanToken ||
        !ts.isIdentifier(condition.left) || !ts.isNumericLiteral(condition.right) ||
        !incrementor || (!ts.isPrefixUnaryExpression(incrementor) && !ts.isPostfixUnaryExpression(incrementor)) ||
        incrementor.operator !== ts.SyntaxKind.PlusPlusToken || !ts.isIdentifier(incrementor.operand) ||
        !this.context.numericUpdates.has(incrementor)) return
    const [declaration] = initializer.declarations
    if (!declaration || !ts.isIdentifier(declaration.name) || !declaration.initializer ||
        !ts.isNumericLiteral(declaration.initializer) || Number(declaration.initializer.text) !== 0) return
    const count = Number(condition.right.text)
    if (!Number.isSafeInteger(count) || count <= 0) return
    const bindings = this.context.bindings
    const symbol = bindings.symbol(declaration.name)
    if (bindings.symbol(condition.left) !== symbol || bindings.symbol(incrementor.operand) !== symbol) return
    const counter = bindings.identifier(declaration.name)
    if (!canUseNativeLoop(body, counter)) return
    // AHK's counted loop index is one-based. The body has only scalar operations.
    const offset: Expression = { kind: 'binary', operator: '-', left: name('A_Index'), right: { kind: 'number', value: 1 } }
    return {
      counter,
      kind: 'counted-loop', count, source: sourcePosition(condition),
      body: [this.initializeBinding(counter, offset, scope), ...body],
    }
  }

  expressionEffect(node: ts.Node, value: Expression, scope: Scope): Statement {
    const source = sourcePosition(node)
    if (value.kind === 'call' ||
        (value.kind === 'sequence' && value.first.kind === 'assign-value' &&
          (value.last.kind === 'call' || value.last.kind === 'assign-value'))) {
      return { kind: 'expression', expression: value, source }
    }
    if (value.kind === 'assign-value') return { ...value, kind: 'assignment', source }
    if (value.kind === 'indexed-write') return { kind: 'indexed-assignment', target: value.target, value: value.value, source }
    if (value.kind === 'member-write') return { kind: 'member-assignment', target: value.target, value: value.value, source }
    return { kind: 'declaration', scope: scope.kind, name: this.context.bindings.allocate('discard'), value, source }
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
    const first = this.context.bindings.allocate('first_iteration')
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

  branch(node: ts.Statement, scope: Scope): Statement[] {
    return ts.isBlock(node) ? this.lowerList(node.statements, scope) : this.lower(node, scope)
  }

  private enumDeclaration(node: ts.EnumDeclaration, scope: Scope): Statement[] {
    if (hasModifier(node, ts.SyntaxKind.DeclareKeyword) || hasModifier(node, ts.SyntaxKind.ConstKeyword)) return []
    const enumName = this.context.bindings.identifier(node.name)
    const object = name(enumName)
    const output: Statement[] = []
    if (!this.emittedEnums.has(enumName)) {
      output.push(this.initializeBinding(enumName, { kind: 'record', fields: [] }, scope))
      this.emittedEnums.add(enumName)
    }
    for (const member of node.members) {
      const key = this.context.records.propertyKey(member.name, scope)
      const constant = this.context.bindings.enumConstant(member)
      const source = sourcePosition(member)
      const initializer = constant === undefined && member.initializer
        ? this.context.expressions.lower(member.initializer, scope) : this.context.expressions.literalValue(constant, member)
      const value = this.context.bindings.allocate('enum_member')
      output.push({ kind: 'declaration', scope: scope.kind, name: value, value: initializer, source })
      const reverse = constant === undefined || typeof constant === 'number'
      output.push({ kind: 'indexed-assignment', target: { kind: 'indexed', object, index: key }, value: name(value), source })
      if (reverse) {
        output.push({
          kind: 'indexed-assignment',
          target: { kind: 'indexed', object, index: this.context.runtimeCall('enumKey', [name(value)]) },
          value: key, source,
        })
      }
    }
    return output
  }

  private forInLoop(node: ts.ForInStatement, scope: Scope): Statement[] {
    const source = this.context.bindings.allocate('enumeration_source')
    const key = this.context.bindings.allocate('key')
    const prepare = this.iterationBinding(node.initializer, name(key), scope)
    return [
      { kind: 'declaration', scope: scope.kind, name: source, value: this.context.expressions.lower(node.expression, scope) },
      {
        kind: 'array-loop', scope: scope.kind,
        items: this.enumerationKeys(name(source)),
        valueName: this.context.bindings.allocate('loop_value'), itemName: key,
        body: [{
          kind: 'if', test: this.enumerationHas(name(key), name(source)),
          then: [...prepare, ...this.branch(node.statement, scope)],
        }],
      },
    ]
  }

  enumerationKeys(value: Expression): Expression {
    return this.context.runtimeCall('dynamicEnumeration', [value])
  }

  enumerationHas(key: Expression, value: Expression): Expression {
    this.context.runtime.add('dynamicEnumeration')
    return call(name('ts_runtime_enumerationHas'), [key, value])
  }

  iterationSource(value: Expression, asynchronous: boolean): Expression {
    this.context.runtime.add('iterator')
    if (asynchronous) this.context.runtime.add('asyncGenerator')
    return call(name(asynchronous ? 'ts_runtime_asyncIterator' : 'ts_runtime_syncIterator'), [value])
  }

  private iteratorLoop(node: ts.ForOfStatement, scope: Scope): Statement[] {
    if (node.awaitModifier) return unsupported(node.awaitModifier)
    const iterator = this.context.bindings.allocate('iterator')
    const result = this.context.bindings.allocate('iteration')
    const value = this.context.bindings.allocate('iteration_value')
    const next = name(result)
    const current = name(iterator)
    const active = this.context.bindings.allocate('iterator_active')
    const error = this.context.bindings.allocate('exception')
    const close: Statement = { kind: 'expression', expression: call(member(current, 'Close'), []) }
    const mark = (value: boolean): Statement => ({ kind: 'assignment', name: active, value: { kind: 'boolean', value } })
    const bindings = this.iterationBinding(node.initializer, name(value), scope)
    return [
      { kind: 'declaration', scope: scope.kind, name: iterator, value: this.iterationSource(this.context.expressions.lower(node.expression, scope), false) },
      { kind: 'declaration', scope: scope.kind, name: active, value: { kind: 'boolean', value: false } },
      {
        kind: 'try',
        body: [{ kind: 'while', test: { kind: 'boolean', value: true }, body: [
          mark(false),
          { kind: 'declaration', scope: scope.kind, name: result, value: call(member(current, 'Next'), []) },
          { kind: 'if', test: call(name('ts_runtime_iteratorDone'), [next]), then: [{ kind: 'break' }] },
          { kind: 'declaration', scope: scope.kind, name: value, value: call(name('ts_runtime_iteratorValue'), [next]) },
          mark(true),
          ...bindings, ...this.branch(node.statement, scope),
        ] }],
        catch: { binding: error, body: [
          { kind: 'if', test: name(active), then: [mark(false), { kind: 'try', body: [close], catch: { body: [] } }] },
          { kind: 'throw', value: name(error) },
        ] },
        finally: [{ kind: 'if', test: name(active), then: [close] }],
      },
    ]
  }

  iterationBinding(
    binding: ts.ForInitializer, value: Expression, scope: Scope,
  ): Statement[] {
    if (!ts.isVariableDeclarationList(binding)) {
      const assignment = this.iterationAssignment(binding, value, scope)
      return [this.expressionEffect(binding, assignment, scope)]
    }
    const [declaration] = binding.declarations
    if (!declaration || binding.flags & ts.NodeFlags.Using) {
      return unsupported(binding)
    }
    return binding.flags & ts.NodeFlags.BlockScoped
      ? this.context.assignments.unpackBinding(declaration.name, value, scope) : this.bindVar(declaration.name, value, scope)
  }

  iterationAssignment(binding: ts.Expression, value: Expression, scope: Scope): Expression {
    return ts.isArrayLiteralExpression(binding) || ts.isObjectLiteralExpression(binding)
      ? this.context.assignments.unpackAssignment(binding, value, scope) : this.context.assignments.writeTarget(binding, value, scope)
  }

  private arrayLoop(node: ts.ForOfStatement, scope: Scope): Statement {
    const binding = node.initializer
    if (node.awaitModifier) return unsupported(node.awaitModifier)
    const kind = this.context.values.kind(node.expression)
    if (kind !== 'array' && kind !== 'string') return unsupported(node.expression)
    const value = this.context.expressions.lower(node.expression, scope)
    const declaration = ts.isVariableDeclarationList(binding) ? binding.declarations[0] : undefined
    const identifier = declaration && ts.isVariableDeclarationList(binding) &&
      (binding.flags & ts.NodeFlags.Let || binding.flags & ts.NodeFlags.Const) &&
      !(binding.flags & ts.NodeFlags.Using) && ts.isIdentifier(declaration.name) ? declaration.name : undefined
    const itemName = identifier ? this.context.bindings.identifier(identifier) : this.context.bindings.allocate('item')
    const body = [
      ...(identifier ? [] : this.iterationBinding(binding, name(itemName), scope)),
      ...this.branch(node.statement, scope),
    ]
    return {
      kind: 'array-loop', scope: scope.kind, items: kind === 'string' ? this.context.runtimeCall('stringItems', [value]) : value,
      valueName: this.context.bindings.allocate('loop_value'),
      ...(kind === 'array' && { array: {
        sourceName: this.context.bindings.allocate('loop_array'),
        slotName: this.context.bindings.allocate('loop_slot'),
        missing: this.context.runtimeCall('undefined', []),
      } }),
      itemName, body, ...(identifier && !scope.suspensionSites && { simpleBinding: true }),
    }
  }
}
