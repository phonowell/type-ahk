import ts from 'typescript'
import { call, name } from '../../ahk.js'
import type { Expression, FunctionDeclaration, Statement } from '../../ahk.js'
import { hasModifier, rejectDecorators } from '../classes.js'
import type { FunctionNode } from '../classes.js'
import { sourcePosition, unsupported } from '../diagnostic.js'
import type { Scope, FunctionOptions, LoweringContext } from './context.js'
import { functionLength, inferredFunctionName, isOrdinaryFunction, needsReceiver, usesFunctionNewTarget } from './function-syntax.js'
import { lowerNativeNumbers } from './native-numbers.js'
import { tailRecursion } from './tail-calls.js'
import { originalSource } from '../javascript-grammar.js'
import { literalEvalUses } from '../literal-functions.js'

export class FunctionLowering {
  constructor(private readonly context: Pick<LoweringContext,
    'assignments' | 'bindings' | 'expressions' | 'runtime' | 'runtimeCall' | 'statements' |
    'suspension' | 'values'
  >) {}

  private readonly receiverBodies = new Map<ts.Node, string>()

  private receiverBody(node: ts.FunctionDeclaration | ts.FunctionExpression): string {
    let body = this.receiverBodies.get(node)
    if (!body) {
      body = this.context.bindings.allocate('receiver_body')
      this.receiverBodies.set(node, body)
    }
    return body
  }

  receiverDeclarations(
    label: string, node: ts.FunctionDeclaration | ts.FunctionExpression, body: ts.Block, anchor?: string,
  ): FunctionDeclaration[] {
    const implementation = this.receiverBody(node)
    const receiver = this.context.bindings.allocate('receiver')
    const args = this.context.bindings.allocate('args')
    return [
      this.lower(implementation, node, body, {
        receiver: name(receiver), receiverParameter: receiver, generatorOwner: label, ...(anchor && { anchor }),
      }),
      {
        kind: 'function', name: label, parameters: [], rest: args, globals: [],
        body: [{ kind: 'return', value: call(name(implementation), [
          this.context.runtimeCall('undefined', []), { kind: 'spread', value: name(args) },
        ]) }],
      },
    ]
  }

  lower(
    functionName: string, node: FunctionNode, body: ts.ConciseBody, options: FunctionOptions = {},
  ): FunctionDeclaration {
    const scope: Scope = {
      kind: 'local', callbacks: [], globals: new Set(), ...(options.receiver && { receiver: options.receiver }),
      ...(options.superHome && { superHome: options.superHome }),
      ...(options.objectHome && { objectHome: options.objectHome }),
      ...(options.newTarget && { newTarget: options.newTarget }),
      ...(options.runSuper && { runSuper: options.runSuper }),
    }
    const argumentCapture = this.captureArguments(node, scope, options)
    if (options.afterSuper) scope.afterSuper = () => options.initialize?.(scope) ?? []
    const hoisted = this.context.statements.hoistVars(body, scope)
    const parameters: FunctionDeclaration['parameters'][number][] =
      options.receiverParameter ? [{ name: options.receiverParameter }] : []
    const defaults: Statement[] = []
    let derived: { initialized: string; receiver: string } | undefined
    const functionNewTarget = usesFunctionNewTarget(node)
    if (options.captureNewTarget || functionNewTarget) {
      this.context.runtime.add('construct')
      const target = this.context.bindings.allocate('new_target')
      const capture = functionNewTarget ? 'ts_runtime_captureFunctionNewTarget' : 'ts_runtime_newTarget'
      defaults.push({ kind: 'declaration', scope: 'local', name: target, value: call(name(capture), []) })
      scope.newTarget = name(target)
    }
    if (options.expressionSuper) {
      const initialized = this.context.bindings.allocate('super_initialized')
      const initialize = this.context.bindings.allocate('initialize_derived')
      const receiver = scope.receiver!
      const home = scope.superHome!
      if (receiver.kind !== 'name') throw new Error('The derived constructor receiver must be a binding.')
      derived = { initialized, receiver: receiver.text }
      const allocation = this.context.bindings.allocate('derived_allocation')
      defaults.push({
        kind: 'declaration', scope: 'local', name: initialized, value: { kind: 'boolean', value: false },
      }, {
        kind: 'declaration', scope: 'local', name: allocation, value: receiver,
      })
      scope.receiver = call(name('ts_runtime_derivedThis'), [name(initialized), receiver])
      const initializerScope: Scope = { ...scope, callbacks: [], globals: new Set() }
      const body = options.initialize?.(initializerScope) ?? []
      scope.callbacks.push({
        kind: 'function', name: initialize, parameters: [], globals: [...initializerScope.globals],
        body: [
          ...initializerScope.callbacks,
          { kind: 'assignment', name: initialized, value: { kind: 'boolean', value: true } },
          ...body,
          { kind: 'return', value: receiver },
        ],
      })
      delete scope.afterSuper
      scope.runSuper = (args) => ({
        kind: 'sequence', first: { kind: 'assign-value', name: receiver.text, value:
          call(name('ts_runtime_invokeSuper'), [home, name(allocation), name(initialized), ...args]) },
        last: call(name(initialize), []),
      })
    }
    let rest: string | undefined
    for (const parameter of node.parameters) {
      rejectDecorators(parameter)
      const identifier = ts.isIdentifier(parameter.name) ? parameter.name : undefined
      if (identifier?.text === 'this') continue
      const binding = identifier ? this.context.bindings.identifier(identifier) : this.context.bindings.allocate('parameter')
      if (parameter.dotDotDotToken) {
        rest = binding
      } else {
        parameters.push({ name: binding, optional: true })
        defaults.push(this.initializeParameter(binding, parameter, scope))
      }
      if (!identifier) defaults.push(...this.context.assignments.unpackBinding(parameter.name, name(binding), scope))
    }
    if (argumentCapture && !rest) rest = this.context.bindings.allocate('remaining_arguments')
    const capture = argumentCapture?.(parameters.slice(options.receiverParameter ? 1 : 0), rest) ?? []

    const isGenerator = 'asteriskToken' in node && !!node.asteriskToken
    const isAsync = hasModifier(node, ts.SyntaxKind.AsyncKeyword)
    if (isGenerator) {
      if (!ts.isBlock(body)) return unsupported(node)
      const step = this.context.suspension.generatorStart(scope, body.statements, isAsync)
      if (isAsync) this.context.runtime.add('iterator')
      this.context.runtime.add(isAsync ? 'asyncGenerator' : 'generator')
      const arguments_: Expression[] = [name(step.name)]
      if (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node)) {
        this.context.runtime.add('specialFunction')
        arguments_.push(call(name('ts_runtime_generatorInstancePrototype'), [name(options.generatorOwner ?? functionName), {
          kind: 'string', value: isAsync ? 'AsyncGenerator' : 'Generator',
        }]))
      } else {
        arguments_.push(this.context.runtimeCall('generatorPrototype', [{
          kind: 'string', value: isAsync ? 'AsyncGenerator' : 'Generator',
        }]))
      }
      if (options.anchor) defaults.unshift({ kind: 'assignment', name: options.anchor, value: name(options.anchor) })
      return {
        kind: 'function', name: functionName, parameters, ...(rest && { rest }), globals: [...scope.globals],
        body: [...scope.callbacks, ...scope.functionCells ?? [], ...capture, ...defaults, ...hoisted, step, {
          kind: 'return', value: call(name(isAsync ? 'ts_runtime_AsyncGenerator' : 'ts_runtime_Generator'), arguments_),
        }], source: sourcePosition(node),
      }
    }
    if (isAsync) {
      const start = this.context.suspension.asyncStart(scope, body, defaults)
      if (options.anchor) {
        start.body.unshift({ kind: 'assignment', name: options.anchor, value: name(options.anchor) })
      }
      this.context.runtime.add('async')
      return {
        kind: 'function', name: functionName, parameters, ...(rest && { rest }), globals: [...scope.globals],
        body: [...scope.callbacks, ...scope.functionCells ?? [], ...capture, ...hoisted, start, {
          kind: 'return', value: call(name('ts_runtime_asyncRun'), [name(start.name)]),
        }],
        source: sourcePosition(node),
      }
    }
    const prologue = options.afterSuper ? [] : options.initialize?.(scope) ?? []
    const bodyScope: Scope = derived ? { ...scope, globals: new Set(), callbacks: [] } : scope
    if (derived) delete bodyScope.closureAnchor
    const statements: Statement[] = [
      ...prologue,
      ...(ts.isBlock(body) ? this.context.suspension.syncStatements(body.statements, bodyScope) :
        [{ kind: 'return' as const, value: this.context.expressions.lower(body, scope), source: sourcePosition(body) }]),
    ]

    if (ts.isBlock(body) && !ts.isConstructorDeclaration(node) &&
        statements.at(-1)?.kind !== 'return' && statements.at(-1)?.kind !== 'throw') {
      statements.push({ kind: 'return', value: this.context.runtimeCall('undefined', []) })
    }

    // An AHK nested function needs a capture to get a fresh identity per outer call.
    if (options.anchor) statements.unshift({ kind: 'assignment', name: options.anchor, value: name(options.anchor) })
    if (bodyScope.closureAnchor) statements.unshift({
      kind: 'declaration', scope: 'local', name: bodyScope.closureAnchor, value: { kind: 'boolean', value: false },
    })
    if (derived) {
      const execute = this.context.bindings.allocate('derived_body')
      const result = this.context.bindings.allocate('derived_result')
      if (statements.at(-1)?.kind !== 'return' && statements.at(-1)?.kind !== 'throw') {
        statements.push({ kind: 'return', value: this.context.runtimeCall('undefined', []) })
      }
      scope.callbacks.push({
        kind: 'function', name: execute, parameters: [], globals: [...bodyScope.globals],
        body: [...bodyScope.callbacks, ...statements],
      })
      statements.splice(0, statements.length, {
        kind: 'declaration', scope: 'local', name: result, value: call(name(execute), []),
      }, {
        kind: 'return', value: call(name('ts_runtime_completeDerived'), [
          name(result), name(derived.initialized), name(derived.receiver),
        ]),
      })
    }
    const nativeNumbers = ts.isFunctionDeclaration(node) && ts.isBlock(body) && !options.anchor && !options.receiver
      ? lowerNativeNumbers(node, body, this.context.bindings) : undefined
    const lowered: FunctionDeclaration = {
      kind: 'function', name: functionName, parameters, ...(rest && { rest }), ...(nativeNumbers && { nativeNumbers }),
      globals: [...scope.globals], body: [...scope.callbacks, ...scope.functionCells ?? [], ...capture, ...defaults, ...hoisted, ...statements],
      source: sourcePosition(node),
    }
    if (!(ts.isFunctionExpression(node) || ts.isFunctionDeclaration(node)) ||
        !node.name || options.receiver || functionNewTarget) return lowered
    const optimized = tailRecursion(lowered, hint => this.context.bindings.allocate(hint))
    if (optimized !== lowered) this.context.runtime.add('tailLoop')
    return optimized
  }

  private captureArguments(node: FunctionNode, scope: Scope, options: FunctionOptions) {
    if (ts.isArrowFunction(node)) {
      if (options.argumentsObject) scope.argumentsObject = options.argumentsObject
      return
    }
    const usesArguments = (child: ts.Node): true | undefined => {
      if (ts.isIdentifier(child) && this.context.bindings.isImplicitArguments(child)) return true
      if (literalEvalUses(child, usesArguments)) return true
      if (ts.isTypeNode(child) || ts.isFunctionLike(child) && !ts.isArrowFunction(child)) return
      return ts.forEachChild(child, usesArguments)
    }
    if (!node.parameters.some(usesArguments) && !(node.body && usesArguments(node.body))) return
    const capture = this.context.bindings.allocate('arguments')
    scope.argumentsObject = name(capture)
    return (parameters: FunctionDeclaration['parameters'], rest?: string): Statement[] => {
      const values = this.context.bindings.allocate('argument_values')
      const array = name(values)
      const append = (items: readonly Expression[]): Statement => ({ kind: 'expression', expression: call({
        kind: 'member', object: array, property: 'Push',
      }, items) })
      const statements: Statement[] = [{ kind: 'declaration', scope: 'local', name: values, value: { kind: 'array', elements: [] } }]
      for (const parameter of parameters) {
        const argument = name(parameter.name)
        statements.push({ kind: 'if', test: call(name('IsSet'), [argument]), then: [append([argument])] })
      }
      if (rest) statements.push(append([{ kind: 'spread', value: name(rest) }]))
      statements.push({ kind: 'declaration', scope: 'local', name: capture, value: this.context.runtimeCall('argumentsObject', [array]) })
      return statements
    }
  }

  private initializeParameter(binding: string, parameter: ts.ParameterDeclaration, scope: Scope): Statement {
    const unset = { kind: 'unary', operator: '!', operand: call(name('IsSet'), [name(binding)]) } as const
    const undefinedValue = this.context.runtimeCall('undefined', [])
    const test = parameter.initializer ? this.context.expressions.binary('||', unset, this.context.expressions.binary('==', name(binding), undefinedValue)) : unset
    return {
      kind: 'if', test, then: [{
        kind: 'assignment', name: binding,
        value: parameter.initializer ? this.context.expressions.lower(parameter.initializer, scope) : undefinedValue,
      }], source: sourcePosition(parameter),
    }
  }

  callableReference(symbol: ts.Symbol, label: string, preserveSource = true): Expression {
    const declaration = symbol.declarations?.find((node): node is ts.FunctionDeclaration | ts.FunctionExpression =>
      (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node)) && !!node.body)
    if (declaration && ts.isFunctionDeclaration(declaration) && this.context.bindings.isMutableFunction(declaration))
      return name(label)
    return this.declarationReference(declaration, label, preserveSource)
  }

  declarationReference(declaration: ts.FunctionDeclaration | ts.FunctionExpression | undefined, label: string, preserveSource = true): Expression {
    let value = name(label)
    if (declaration && needsReceiver(declaration)) {
      this.context.runtime.add('receiverFunction')
      value = call(name('ts_runtime_registerReceiver'), [value, name(this.receiverBody(declaration))])
    }
    return declaration && preserveSource ? this.withFunctionSource(value, declaration) : value
  }

  functionSourceText(declaration: ts.FunctionLikeDeclaration): Expression {
    const file = declaration.getSourceFile()
    const lastPrefix = ts.getModifiers(declaration)?.filter(modifier =>
      modifier.kind === ts.SyntaxKind.ExportKeyword || modifier.kind === ts.SyntaxKind.DefaultKeyword ||
      modifier.kind === ts.SyntaxKind.StaticKeyword).at(-1)
    let start = declaration.getStart(file)
    if (lastPrefix) {
      const scanner = ts.createScanner(ts.ScriptTarget.Latest, true, ts.LanguageVariant.Standard, file.text)
      scanner.setTextPos(lastPrefix.end)
      scanner.scan()
      start = scanner.getTokenStart()
    }
    const source = originalSource(file).slice(start, declaration.end)
    return /[\u0000\p{Surrogate}]/u.test(source) ? { kind: 'boolean', value: false }
      : source.length <= 2048 ? { kind: 'string', value: source } : {
      kind: 'array', elements: source.match(/[\s\S]{1,2048}/gu)!.map(value => ({ kind: 'string', value })),
    }
  }

  withFunctionSource(value: Expression, declaration: ts.FunctionLikeDeclaration, propertyName?: Expression): Expression {
    const sourceText = this.functionSourceText(declaration)
    const constructorKind = !isOrdinaryFunction(declaration) ? 0 : usesFunctionNewTarget(declaration) ? 2 : 1
    const label = declaration.name && ts.isIdentifier(declaration.name) ? declaration.name.text
      : ts.isArrowFunction(declaration) || ts.isFunctionExpression(declaration) ? inferredFunctionName(declaration)
      : ts.isFunctionDeclaration(declaration) ? 'default' : ''
    const callback = this.context.runtimeCall('functionSource', [value, sourceText, { kind: 'number', value: constructorKind },
      { kind: 'number', value: functionLength(declaration) }, propertyName ?? { kind: 'string', value: label }])
    const async = hasModifier(declaration, ts.SyntaxKind.AsyncKeyword)
    const generator = 'asteriskToken' in declaration && !!declaration.asteriskToken
    if (!async && !generator) return callback
    return this.context.runtimeCall('specialFunction', [callback, {
      kind: 'string', value: generator ? async ? 'AsyncGenerator' : 'Generator' : 'Async',
    }])
  }

  callback(node: ts.Expression, scope: Scope, bindingName?: Expression): Expression {
    this.context.values.require(node, 'callable')
    if (!ts.isArrowFunction(node) && !ts.isFunctionExpression(node)) return this.context.expressions.lower(node, scope)
    if (node.modifiers?.some((modifier) => modifier.kind !== ts.SyntaxKind.AsyncKeyword)) return unsupported(node)
    const callback = ts.isFunctionExpression(node) && node.name
      ? this.context.bindings.identifier(node.name) : this.context.bindings.allocate('callback')
    if (ts.isFunctionExpression(node) && (node.asteriskToken || node.name)) {
      const factory = this.context.bindings.allocate(node.asteriskToken ? 'generator_factory' : 'function_factory')
      const anchor = this.context.bindings.allocate('generator_closure')
      const receivesThis = needsReceiver(node)
      const declarations = receivesThis ? this.receiverDeclarations(callback, node, node.body, anchor)
        : [this.lower(callback, node, node.body, { anchor })]
      if (receivesThis) this.context.runtime.add('receiverFunction')
      const value = receivesThis
        ? call(name('ts_runtime_registerReceiver'), [name(callback), name(this.receiverBody(node))]) : name(callback)
      scope.callbacks.push({
        kind: 'function', name: factory, parameters: [], globals: [], body: [
          { kind: 'declaration', scope: 'local', name: anchor, value: { kind: 'boolean', value: false } },
          ...declarations,
          { kind: 'return', value: value },
        ],
      })
      return this.withFunctionSource(call(name(factory), []), node, node.name ? undefined : bindingName)
    }
    if (ts.isFunctionExpression(node) && needsReceiver(node)) {
      const receiver = this.context.bindings.allocate('receiver')
      scope.callbacks.push(this.lower(callback, node, node.body, { receiver: name(receiver), receiverParameter: receiver }))
      return this.withFunctionSource(this.context.runtimeCall('receiverFunction', [{ kind: 'bind', name: callback }]), node, bindingName)
    }
    const receiver = ts.isArrowFunction(node) ? scope.receiver : undefined
    const superHome = ts.isArrowFunction(node) ? scope.superHome : undefined
    const newTarget = ts.isArrowFunction(node) ? scope.newTarget : undefined
    const argumentsObject = ts.isArrowFunction(node) ? scope.argumentsObject : undefined
    const runSuper = ts.isArrowFunction(node) ? scope.runSuper : undefined
    scope.callbacks.push(this.lower(callback, node, node.body, {
      ...(receiver && { receiver }), ...(superHome && { superHome }), ...(newTarget && { newTarget }),
      ...(argumentsObject && { argumentsObject }),
      ...(ts.isArrowFunction(node) && scope.objectHome && { objectHome: scope.objectHome }),
      ...(runSuper && { runSuper }),
    }))
    const reference: Expression = { kind: 'bind', name: callback }
    return this.withFunctionSource(reference, node, ts.isFunctionExpression(node) && node.name ? undefined : bindingName)
  }
}
