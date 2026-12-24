import ts from 'typescript'
import { call, member, name } from '../../ahk.js'
import type { ClassDeclaration, Expression, FunctionDeclaration, MemberValue, Statement } from '../../ahk.js'
import { containsSuspension } from '../suspension.js'
import { classHeritage, classKey, decoratorsOf, hasModifier, rejectDecorators } from '../classes.js'
import { sourcePosition, unsupported } from '../diagnostic.js'
import type { Scope, FunctionOptions, LoweringContext } from './context.js'
import { wellKnownSymbols } from '../../symbol-intrinsics.js'
import { classLength, functionLength, inferredFunctionName } from './function-syntax.js'
import { directEvalOrigin, literalEvalUses } from '../literal-functions.js'

interface ElementDecorators {
  callbacks: Expression
  displayName: Expression
  extras: Expression
  initializers?: Expression
}

export function findInElementScope(
  node: ts.ClassElement | ts.FunctionExpression, test: (child: ts.Node) => boolean,
): ts.Node | undefined {
  const visit = (child: ts.Node): ts.Node | undefined => {
    if (test(child) || literalEvalUses(child, (body) => visit(body) ? true : undefined)) return child
    if (ts.isTypeNode(child) || ts.isClassLike(child)) return
    if (ts.isFunctionLike(child) && !ts.isArrowFunction(child)) {
      return child.name && ts.isComputedPropertyName(child.name) ? visit(child.name.expression) : undefined
    }
    return ts.forEachChild(child, visit)
  }
  return ts.forEachChild(node, visit)
}

function usesNewTarget(node: ts.ConstructorDeclaration): boolean {
  return !!findInElementScope(node, (child) => ts.isMetaProperty(child) && child.keywordToken === ts.SyntaxKind.NewKeyword)
}

function hasSuperExpression(node: ts.ConstructorDeclaration): boolean {
  return !!findInElementScope(node, (child) => ts.isCallExpression(child) &&
    child.expression.kind === ts.SyntaxKind.SuperKeyword && !ts.isExpressionStatement(child.parent))
}

function needsLexicalSuper(member: ts.ClassElement): boolean {
  const outsideMethod = ts.isClassStaticBlockDeclaration(member) ||
    (ts.isPropertyDeclaration(member) && hasModifier(member, ts.SyntaxKind.StaticKeyword)) ||
    (ts.isMethodDeclaration(member) && (!!member.asteriskToken || hasModifier(member, ts.SyntaxKind.AsyncKeyword)))
  return !!findInElementScope(member, (child) => {
    if (child.kind !== ts.SyntaxKind.SuperKeyword) return false
    if (outsideMethod || directEvalOrigin(child.getSourceFile())) return true
    const reference = child.parent
    if (ts.isPropertyAccessExpression(reference) || ts.isElementAccessExpression(reference)) {
      const use = reference.parent
      if (ts.isBinaryExpression(use) && use.left === reference || ts.isCallExpression(use) && use.questionDotToken ||
          ts.isPrefixUnaryExpression(use) || ts.isPostfixUnaryExpression(use)) return true
    }
    for (let owner = child.parent; owner !== member; owner = owner.parent) {
      if (ts.isArrowFunction(owner)) return true
    }
    return false
  })
}

export class ClassLowering {
  constructor(private readonly context: Pick<LoweringContext,
    'assignments' | 'bindings' | 'expressions' | 'functions' | 'runtime' | 'runtimeCall' | 'statements' |
    'suspension' | 'values'
  >) {}

  // Adapter maps are finalized after lowering discovers opaque host boundaries.
  // Until then they contain all members, including ones used by inherited hooks.
  private readonly adapters: { kind: string, keys: string[], args: Expression[] }[] = []

  selectBuiltinMethods(keys?: ReadonlySet<string>) {
    if (!keys) return
    for (const { kind, keys: names, args } of this.adapters) {
      for (let i = names.length - 1; i >= 0; i--) {
        const key = names[i]!
        if (keys.has(key)) continue
        if (kind === 'RegExp' && key === 'exec' && ['test', 'match', 'matchAll', 'replace', 'replaceAll', 'search', 'split']
          .some(operation => keys.has(operation))) continue
        args.splice(i * 2, 2)
      }
    }
  }

  private readonly privateOwners = new Map<ts.ClassLikeDeclaration, string>()

  classBinding(node: ts.ClassDeclaration): string {
    return node.name ? this.context.bindings.identifier(node.name) : this.context.bindings.defaultExport(node)
  }

  nativeClass(node: ts.ClassDeclaration): boolean {
    if (this.context.bindings.needsRuntimeClass(node)) return false
    if (!ts.isSourceFile(node.parent) && !ts.isModuleBlock(node.parent)) return false
    if (hasModifier(node, ts.SyntaxKind.DeclareKeyword) || node.getSourceFile().isDeclarationFile) return false
    if (decoratorsOf(node).length || node.members.some((member) => decoratorsOf(member).length)) return false
    if (node.members.some((member) => hasModifier(member, ts.SyntaxKind.AccessorKeyword))) return false
    if (node.members.some((member) => ts.isConstructorDeclaration(member) && hasSuperExpression(member))) return false
    if (node.members.some(needsLexicalSuper)) return false
    if (node.members.some((member) => member.name && ts.isComputedPropertyName(member.name) &&
        (this.isDynamicClassKey(member.name.expression) || hasModifier(member, ts.SyntaxKind.StaticKeyword) &&
          ts.isStringLiteralLike(member.name.expression) && member.name.expression.text === 'prototype'))) return false
    // AHK rejects duplicate method declarations. Runtime installation lets a
    // later JavaScript method replace an earlier one with the same key.
    const methods = new Set<string>()
    for (const member of node.members) {
      if (!ts.isMethodDeclaration(member) || !member.body || ts.isPrivateIdentifier(member.name)) continue
      const key = member.name
      if (ts.isComputedPropertyName(key) && !ts.isStringLiteralLike(key.expression) && !ts.isNumericLiteral(key.expression)) continue
      const id = String(hasModifier(member, ts.SyntaxKind.StaticKeyword)) + ':' + classKey(key).text
      if (methods.has(id)) return false
      methods.add(id)
    }
    const computedSuper = (child: ts.Node): true | undefined => {
      if (ts.isClassLike(child) || ts.isTypeNode(child)) return undefined
      if ((ts.isPropertyAccessExpression(child) || ts.isElementAccessExpression(child)) &&
          child.expression.kind === ts.SyntaxKind.SuperKeyword && ts.isOptionalChain(child.parent)) return true
      if (ts.isElementAccessExpression(child) && child.expression.kind === ts.SyntaxKind.SuperKeyword &&
          this.isDynamicClassKey(child.argumentExpression)) return true
      return ts.forEachChild(child, computedSuper)
    }
    if (node.members.some(computedSuper)) return false
    const base = classHeritage(node)
    if (node.members.some((member) => ts.isConstructorDeclaration(member) && member.body &&
        (base || findInElementScope(member, (child) => ts.isReturnStatement(child) && !!child.expression)))) return false
    if (!base) return true
    if (!ts.isIdentifier(base)) return false
    const declaration = this.context.bindings.symbol(base).valueDeclaration
    return !!declaration && ts.isClassDeclaration(declaration) && this.nativeClass(declaration)
  }

  classDeclaration(node: ts.ClassDeclaration, scope: Scope): Statement[] {
    rejectDecorators(node)
    const className = this.classBinding(node)
    this.privateOwners.set(node, className)
    const parent = classHeritage(node)
    const base = parent && this.context.expressions.lower(parent, scope)
    if (base && (base.kind !== 'name' || this.context.values.kind(parent!) !== 'constructor')) return unsupported(parent!)
    const current = name('this')
    const constructorMember = {
      kind: 'method' as const, static: false, method: this.classConstructor(node, '__New', { receiver: current }, !!base),
    }
    const members: ClassDeclaration['members'][number][] = [constructorMember]
    const staticReceiver = name(className)
    this.context.runtime.add('runtimeClass')
    const staticScope: Scope = { ...scope, receiver: staticReceiver }
    const staticBody = this.installPrivateMethods(node, staticReceiver, true)
    const reflection: Statement[] = [
      { kind: 'expression', expression: call(name('ts_runtime_registerClassPrototype'), [staticReceiver]) },
      { kind: 'expression', expression: this.context.runtimeCall('functionArity', [
        staticReceiver, { kind: 'number', value: classLength(node) }, { kind: 'string', value: node.name?.text ?? 'default' },
      ]) },
    ]
    const markArity = (method: ts.MethodDeclaration | ts.AccessorDeclaration, isStatic: boolean, slot: string) => {
      this.context.runtime.add('functionSource')
      reflection.push({ kind: 'expression', expression: call(name('ts_runtime_nativeMethodSource'), [
        isStatic ? staticReceiver : member(staticReceiver, 'Prototype'),
        { kind: 'string', value: this.classMemberName(method.name) },
        { kind: 'string', value: slot }, { kind: 'number', value: functionLength(method) }, this.displayName(method.name),
        this.context.functions.functionSourceText(method),
      ]) })
    }
    const properties = new Map<string, Extract<ClassDeclaration['members'][number], { kind: 'property' }>>()
    for (const member of node.members) {
      if (ts.isIndexSignatureDeclaration(member)) continue
      rejectDecorators(member)
      const isStatic = hasModifier(member, ts.SyntaxKind.StaticKeyword)
      if (ts.isClassStaticBlockDeclaration(member)) staticBody.push(...this.context.statements.branch(member.body, staticScope))
      else if (ts.isPropertyDeclaration(member) && isStatic) {
        staticBody.push(...this.classField(member, staticReceiver, staticScope))
      } else if (ts.isMethodDeclaration(member) && member.body) {
        markArity(member, isStatic, 'Call')
        members.push({
          kind: 'method', static: isStatic,
          method: this.context.functions.lower(this.classMemberName(member.name), member, member.body, { receiver: current }),
        })
      } else if ((ts.isGetAccessorDeclaration(member) || ts.isSetAccessorDeclaration(member)) && member.body) {
        markArity(member, isStatic, ts.isGetAccessorDeclaration(member) ? 'Get' : 'Set')
        const property = this.classMemberName(member.name)
        const key = String(isStatic) + property
        const prior = properties.get(key)
        const accessor = ts.isGetAccessorDeclaration(member) ? 'get' : 'set'
        properties.set(key, {
          kind: 'property', static: isStatic, name: property,
          ...prior, [accessor]: this.context.functions.lower(property, member, member.body, { receiver: current }),
        })
      } else if (!ts.isConstructorDeclaration(member) && !ts.isMethodDeclaration(member) &&
          !ts.isPropertyDeclaration(member) && !ts.isSemicolonClassElement(member) && !ts.isAccessor(member)) {
        return unsupported(member)
      }
    }
    const declaration: ClassDeclaration = {
      kind: 'class', name: className, ...(base && { base: base.text }), members: [...members, ...properties.values()],
    }
    if (!scope.module) return [declaration, ...reflection, ...staticBody]
    scope.module.declarations.push({ ...declaration, source: sourcePosition(node) })
    return [...reflection, ...staticBody]
  }

  runtimeClass(node: ts.ClassLikeDeclaration, scope: Scope, bindingName?: Expression): Expression {
    this.context.runtime.add('runtimeClass')
    const factory = this.context.bindings.allocate('class_factory')
    const className = node.name ? this.context.bindings.identifier(node.name)
      : ts.isClassDeclaration(node) ? this.classBinding(node) : this.context.bindings.allocate('class_value')
    const parameters: FunctionDeclaration['parameters'][number][] = []
    const args: Expression[] = []
    const pass = (label: string, value: Expression): Expression => {
      const temporary = this.context.bindings.allocate(label)
      parameters.push({ name: temporary })
      args.push(value)
      return name(temporary)
    }
    const decoratorValues = (list: readonly ts.Decorator[], evaluation: Scope): Expression => ({
      kind: 'array', elements: list.map(({ expression }) => this.context.expressions.lower(expression, evaluation)),
    })
    const decorators = decoratorsOf(node)
    const classDecorators = decorators.length ? pass('decorators', decoratorValues(decorators, scope)) : undefined
    const original = classDecorators ? this.context.bindings.allocate('original_class') : className
    const parent = classHeritage(node)
    const parentValue = parent && this.context.assignments.unwrapAssignmentTarget(parent)
    const nullPrototype = parentValue?.kind === ts.SyntaxKind.NullKeyword
    const builtin = parentValue && this.classBuiltinBase(parentValue)
    const selfReference = parentValue && ts.isIdentifier(parentValue) && node.name &&
      parentValue.text === node.name.text && this.context.bindings.symbol(parentValue).valueDeclaration === node
    // Heritage closures capture the immutable class name before the base
    // is evaluated. The outer declaration may later be reassigned.
    let inner: string | undefined
    if (parentValue && !selfReference && node.name && !scope.suspensionSites) {
      const collect = (child: ts.Node): void => {
        if (ts.isIdentifier(child) && child.text === node.name!.text &&
            this.context.bindings.symbol(child).valueDeclaration === node) {
          inner ??= this.context.bindings.allocate('heritage_class')
          this.context.bindings.heritageNames.set(child, inner)
        }
        ts.forEachChild(child, collect)
      }
      collect(parentValue)
    }
    const heritageScope: Scope = inner ? { ...scope, kind: 'local', callbacks: [], globals: new Set() } : scope
    const base = selfReference ? this.context.expressions.unboundName(parentValue)
      : builtin ?? (!parentValue || nullPrototype ? name('Object') : this.context.expressions.lower(parentValue, heritageScope))
    const classValue = name(className)
    const suspensionKind = this.context.suspension.suspensionKind(scope)
    const hasSuspendedElements = scope.suspensionSites && node.members.some((member) => {
      return decoratorsOf(member).some(({ expression }) => containsSuspension(expression, suspensionKind)) ||
        !!member.name && ts.isComputedPropertyName(member.name) && containsSuspension(member.name.expression, suspensionKind)
    })
    // Suspended element expressions run as factory arguments in the enclosing continuation.
    const captureOwner = hasSuspendedElements || node.members.some(member =>
      member.name && ts.isComputedPropertyName(member.name)) && node.members.some(member =>
      member.name && ts.isPrivateIdentifier(member.name))
    const evaluationOwner = captureOwner ? this.context.bindings.allocate('class_before_elements') : original
    this.privateOwners.set(node, evaluationOwner)
    parameters.push({ name: original })
    const createClass = this.context.runtimeCall('functionArity', [call(name('ts_runtime_registerClassPrototype'), [
      call(name('ts_runtime_createClass'), [
        base,
        { kind: 'boolean', value: nullPrototype },
        ...(parent && !node.members.length ? [
          { kind: 'string' as const, value: '' }, { kind: 'string' as const, value: '' }, { kind: 'boolean' as const, value: true },
        ] : []),
      ]),
    ]), { kind: 'number', value: classLength(node) },
    node.name ? { kind: 'string', value: node.name.text } : bindingName ?? {
      kind: 'string', value: ts.isClassDeclaration(node) ? 'default' : inferredFunctionName(node),
    }])
    let initialized = createClass
    if (inner) {
      const evaluate = this.context.bindings.allocate('evaluate_heritage')
      scope.callbacks.push({ kind: 'function', name: evaluate, parameters: [], globals: [...heritageScope.globals],
        body: [{ kind: 'declaration', scope: 'local', name: inner }, ...heritageScope.callbacks,
          { kind: 'assignment', name: inner, value: createClass }, { kind: 'return', value: name(inner) }] })
      initialized = call(name(evaluate), [])
    }
    args.push(captureOwner ? { kind: 'assign-value', name: evaluationOwner, value: initialized } : initialized)
    const homeClass = name(original)
    const prototype = member(homeClass, 'Prototype')
    const receiver = this.context.bindings.allocate('receiver')
    const target: Scope = {
      kind: 'local', callbacks: [], globals: new Set(), receiver: classValue, superHome: homeClass,
    }
    const keys = new Map<ts.ClassElement, Expression>()
    const backing = new Map<ts.ClassElement, Expression>()
    const decorated = new Map<ts.ClassElement, ElementDecorators>()
    const setup: Statement[] = []
    const local = (label: string, value: Expression): Expression => {
      const binding = this.context.bindings.allocate(label)
      setup.push({ kind: 'declaration', scope: 'local', name: binding, value })
      return name(binding)
    }
    const list = (label: string): Expression => local(label, { kind: 'array', elements: [] })
    const hasDecorators = !!classDecorators || node.members.some((member) => decoratorsOf(member).length)
    const extras = hasDecorators ? {
      instance: list('instance_initializers'), static: list('static_initializers'), class: list('class_initializers'),
    } : undefined
    const evaluation: Scope = hasSuspendedElements ? scope : {
      kind: 'local', callbacks: target.callbacks, globals: target.globals,
      ...(scope.receiver && { receiver: scope.receiver }),
      ...(scope.superHome && { superHome: scope.superHome }),
      ...(scope.newTarget && { newTarget: scope.newTarget }),
      ...(scope.argumentsObject && { argumentsObject: scope.argumentsObject }),
    }
    const evaluateElement = hasSuspendedElements ? pass : local
    if (extras) {
      this.context.runtime.add('decorators')
    }
    for (const member of node.members) {
      const memberDecorators = decoratorsOf(member)
      const callbacks = memberDecorators.length
        ? evaluateElement('decorators', decoratorValues(memberDecorators, evaluation))
        : undefined
      const key = member.name
      if (!key) {
        if (callbacks) return unsupported(decoratorsOf(member)[0]!)
        continue
      }
      if (ts.isPropertyDeclaration(member) && hasModifier(member, ts.SyntaxKind.AccessorKeyword)) {
        backing.set(member, { kind: 'string', value: this.context.bindings.allocate('accessor_storage') })
        this.context.runtime.add('decorators')
      }
      // Decorator contexts need the source spelling before it is mapped to an AHK member.
      let displayName: Expression | undefined
      if (ts.isComputedPropertyName(key) && this.isDynamicClassKey(key.expression)) {
        if (callbacks) {
          displayName = evaluateElement('decorated_key', this.context.runtimeCall('propertyKey', [this.context.expressions.lower(key.expression, evaluation)]))
          this.context.runtime.add('classKey')
          keys.set(member, local('class_key', call(name('ts_runtime_classKey'), [displayName])))
        } else if (hasDecorators) {
          keys.set(member, evaluateElement('class_key', this.classKeyValue(key.expression, evaluation)))
        } else {
          keys.set(member, pass('class_key', this.classKeyValue(key.expression, scope)))
        }
      }
      if (!callbacks) continue
      if (!displayName && ts.isComputedPropertyName(key)) {
        const symbol = this.wellKnownSymbol(key.expression)
        if (symbol) displayName = this.symbolValue(symbol)
      }
      const field = ts.isPropertyDeclaration(member)
      decorated.set(member, {
        callbacks, displayName: displayName ?? { kind: 'string', value: classKey(key).text },
        extras: field ? list('field_extra_initializers')
          : hasModifier(member, ts.SyntaxKind.StaticKeyword) ? extras!.static : extras!.instance,
        ...(field && { initializers: list('field_initializers') }),
      })
    }
    this.privateOwners.set(node, original)
    const metadata = extras && local('decorator_metadata', call(name('ts_runtime_newDecoratorMetadata'), [homeClass]))
    const methods: Statement[] = []
    const staticBody = this.installPrivateMethods(node, homeClass, true)
    const applications: Statement[][] = [[], [], [], []]
    const installMethod = (home: Expression, property: Expression, callback: Expression, node: ts.Node): void => {
      methods.push({
        kind: 'expression', expression: call(name('ts_runtime_defineClassMethod'), [
          home, property, callback,
        ]), source: sourcePosition(node),
      })
    }
    const constructor = this.context.bindings.allocate('constructor')
    target.callbacks.push(this.classConstructor(node, constructor, {
      receiver: name(receiver), receiverParameter: receiver, superHome: prototype,
    }, !!parent, keys, decorated, extras?.instance, backing))
    installMethod(prototype, { kind: 'string', value: '__New' }, name(constructor), node)
    for (const member of node.members) {
      if (ts.isIndexSignatureDeclaration(member)) continue
      const isStatic = hasModifier(member, ts.SyntaxKind.StaticKeyword)
      const home = isStatic ? homeClass : prototype
      const decoration = decorated.get(member)
      const property: Expression | undefined = member.name && (keys.get(member) ??
        { kind: 'string', value: this.classMemberName(member.name) })
      if (ts.isClassStaticBlockDeclaration(member)) {
        staticBody.push(...this.context.statements.branch(member.body, target))
      } else if (ts.isPropertyDeclaration(member)) {
        const storage = backing.get(member)
        if (storage) methods.push({
          kind: 'expression', expression: call(name('ts_runtime_defineAutoAccessor'), [home, property!, storage]),
          source: sourcePosition(member),
        })
        if (isStatic) staticBody.push(...this.classField(member, homeClass, target, property, decoration, storage))
      } else if ((ts.isMethodDeclaration(member) || ts.isAccessor(member)) && member.body) {
        const callback = this.context.bindings.allocate('class_member')
        target.callbacks.push(this.context.functions.lower(callback, member, member.body, {
          receiver: name(receiver), receiverParameter: receiver, superHome: home,
        }))
        const prefix = ts.isGetAccessorDeclaration(member) ? 'get ' : ts.isSetAccessorDeclaration(member) ? 'set ' : ''
        const implementation = this.context.functions.withFunctionSource(name(callback), member,
          call(name('ts_runtime_functionDisplayName'), [
            this.displayName(member.name, keys.get(member)), { kind: 'string', value: prefix },
          ]))
        if (ts.isMethodDeclaration(member)) {
          installMethod(home, property!, implementation, member)
        } else {
          methods.push({
            kind: 'expression', expression: call(name('ts_runtime_defineClassAccessor'), [
              home, property!, { kind: 'string', value: ts.isGetAccessorDeclaration(member) ? 'Get' : 'Set' }, implementation,
            ]), source: sourcePosition(member),
          })
        }
      } else if (!ts.isConstructorDeclaration(member) && !ts.isMethodDeclaration(member) &&
          !ts.isSemicolonClassElement(member) && !ts.isAccessor(member)) {
        return unsupported(member)
      }
      if (!decoration || !property || !metadata) continue
      const kind = ts.isPropertyDeclaration(member) ? backing.has(member) ? 'accessor' : 'field' : ts.isMethodDeclaration(member) ? 'method'
        : ts.isGetAccessorDeclaration(member) ? 'getter' : 'setter'
      const privateOwner = member.name && ts.isPrivateIdentifier(member.name) ? homeClass
        : { kind: 'boolean' as const, value: false }
      const order = (kind === 'field' ? 2 : 0) + (isStatic ? 0 : 1)
      applications[order]!.push({
        kind: 'expression', source: sourcePosition(member), expression: call(name('ts_runtime_applyElementDecorators'), [
          home, property, decoration.callbacks, { kind: 'string', value: kind }, decoration.displayName,
          { kind: 'boolean', value: isStatic }, privateOwner, decoration.extras,
          decoration.initializers ?? { kind: 'boolean', value: false }, metadata,
        ]),
      })
    }
    const classSetup: Statement[] = classDecorators && extras && metadata ? [{
      kind: 'declaration', scope: 'local', name: className,
      value: call(name('ts_runtime_applyClassDecorators'), [
        homeClass, classDecorators, { kind: 'string', value: node.name?.text ?? '' }, extras.class, metadata,
      ]),
    }] : []
    scope.callbacks.push({
      kind: 'function', name: factory, parameters, globals: [...target.globals],
      body: [
        ...target.callbacks, ...setup, ...methods, ...applications.flat(), ...classSetup,
        ...(metadata ? [{ kind: 'expression' as const,
          expression: call(name('ts_runtime_publishDecoratorMetadata'), [classValue, metadata]),
        }] : []),
        ...(extras ? [this.decoratorInitializers(homeClass, extras.static)] : []),
        ...staticBody,
        ...(classDecorators && extras ? [this.decoratorInitializers(classValue, extras.class)] : []),
        { kind: 'return', value: classValue },
      ],
      source: sourcePosition(node),
    })
    return call(name(factory), args)
  }

  classBuiltinBase(node: ts.Expression): Expression | undefined {
    if (!ts.isIdentifier(node) || !this.context.bindings.isStandard(node, node.text)) return
    const kind = node.text
    const literal = (value: string): Expression => ({ kind: 'string', value })
    const adapt = (
      base: string | Expression, initializer: string | undefined, methods: Readonly<Record<string, string | Expression>>,
      fields: Readonly<Record<string, string>> = {},
    ): Expression => {
      this.context.runtime.add('classKey')
      const entries = (members: Readonly<Record<string, string | Expression>>): Expression => {
        const args = Object.entries(members).flatMap(([key, value]) => [
          literal(this.context.bindings.namedClassMember(key)), typeof value === 'string' ? literal(value) : value,
        ])
        if (members === methods) this.adapters.push({ kind, keys: Object.keys(members), args })
        return call(name('Map'), args)
      }
      return this.context.runtimeCall('builtinClass', [
        literal(kind), typeof base === 'string' ? name(base) : base, initializer ? name(initializer) : { kind: 'boolean', value: false },
        entries(methods), entries(fields),
      ])
    }
    switch (kind) {
      case 'Object': return name('Object')
      case 'Function': return adapt('Object', 'ts_runtime_superFunction', {})
      case 'Boolean':
        return adapt('Object', 'ts_runtime_superBoolean', {
          valueOf: name('ts_runtime_boxValue'),
          toString: name('ts_runtime_boxString'),
        })
      case 'Number': {
        const bind = (helper: string, argument: string) => call(member(name(helper), 'Bind'), [literal(argument)])
        return adapt('Object', 'ts_runtime_superNumber', {
          valueOf: bind('ts_runtime_scalarValueOf', 'Number'),
          toString: bind('ts_runtime_numberFormat', 'toString'),
          toFixed: bind('ts_runtime_numberFormat', 'toFixed'),
          toExponential: bind('ts_runtime_numberFormat', 'toExponential'),
          toPrecision: bind('ts_runtime_numberFormat', 'toPrecision'),
          toLocaleString: bind('ts_runtime_numericLocaleString', 'Number'),
        })
      }
      case 'String':
        this.context.runtime.add('stringOperations')
        return adapt('ts_runtime_BoxedString', undefined, {}, { length: 'StringLength' })
      case 'Date':
        return adapt(member(this.context.runtimeCall('dateIntrinsic', []), 'NativeClass'), undefined, {
          getTime: name('ts_runtime_Date_GetTime'), toISOString: name('ts_runtime_Date_ToISOString'),
          toJSON: name('ts_runtime_dateToJSON'),
        })
      case 'RegExp':
        this.context.runtime.add('builtinRegExpClass')
        return adapt('ts_runtime_RegExp', 'ts_runtime_superRegExp', {
          exec: name('ts_runtime_regexpExec'), test: name('ts_runtime_regexpTest'), toString: name('ts_runtime_builtinRegExpString'),
        }, {
          source: 'Source', flags: 'Flags', global: 'Global', ignoreCase: 'IgnoreCase', multiline: 'Multiline',
          dotAll: 'DotAll', sticky: 'Sticky', unicode: 'Unicode', unicodeSets: 'UnicodeSets', hasIndices: 'HasIndices',
          lastIndex: 'LastIndex',
        })
      case 'Error':
        this.context.runtime.add('builtinErrorClass')
        return adapt('Error', 'ts_runtime_superError', { toString: name('ts_runtime_builtinErrorString') })
      case 'Array':
        this.context.runtime.add('builtinArrayClass')
        return adapt('Array', 'ts_runtime_superArray', {
          push: name('ts_runtime_builtinArrayPush'), pop: name('ts_runtime_builtinArrayPop'),
        })
    }
  }

  private decoratorInitializers(receiver: Expression, initializers: Expression): Statement {
    return { kind: 'expression', expression: call(name('ts_runtime_runDecorators'), [receiver, initializers]) }
  }

  private classConstructor(
    node: ts.ClassLikeDeclaration, functionName: string, options: FunctionOptions & { receiver: Expression }, derived: boolean,
    keys?: ReadonlyMap<ts.ClassElement, Expression>, decorated?: ReadonlyMap<ts.ClassElement, ElementDecorators>,
    extras?: Expression, backing?: ReadonlyMap<ts.ClassElement, Expression>,
  ): FunctionDeclaration {
    const fields = node.members.filter((member): member is ts.PropertyDeclaration =>
      ts.isPropertyDeclaration(member) && !hasModifier(member, ts.SyntaxKind.StaticKeyword))
    const ctor = node.members.find((member): member is ts.ConstructorDeclaration =>
      ts.isConstructorDeclaration(member) && !!member.body)
    const initialize = (target: Scope): Statement[] => {
      const parameterFields = (ctor?.parameters ?? []).flatMap((parameter) =>
        ts.isIdentifier(parameter.name) && ts.isParameterPropertyDeclaration(parameter, parameter.parent)
          ? [{ parameter, key: this.context.bindings.classMember(parameter.name), value: this.context.bindings.identifier(parameter.name) }]
          : [],
      )
      const body = [
        ...this.installPrivateMethods(node, options.receiver, false),
        ...(extras ? [this.decoratorInitializers(options.receiver, extras)] : []),
        ...parameterFields.map(({ parameter, key }): Statement => ({
          kind: 'expression', expression: call(name('ts_runtime_classDefineField'), [
            options.receiver, { kind: 'string', value: key }, this.context.runtimeCall('undefined', []),
          ]), source: sourcePosition(parameter),
        })),
        ...fields.flatMap((field) => this.classField(field, options.receiver, target,
          keys?.get(field), decorated?.get(field), backing?.get(field))),
      ]
      for (const { parameter, key, value } of parameterFields) {
        body.push({
          kind: 'expression', source: sourcePosition(parameter), expression: call(name('ts_runtime_classWrite'), [
            options.receiver, { kind: 'string', value: key }, name(value),
          ]),
        })
      }
      return body
    }
    if (ctor?.body) {
      return this.context.functions.lower(functionName, ctor, ctor.body, {
        ...options, initialize, afterSuper: derived, captureNewTarget: usesNewTarget(ctor),
        expressionSuper: derived && !!options.superHome,
      })
    }
    const target: Scope = {
      kind: 'local', callbacks: [], globals: new Set(), receiver: options.receiver,
      ...(options.superHome && { superHome: options.superHome }),
    }
    const rest = this.context.bindings.allocate('args')
    const parameters = options.receiverParameter ? [{ name: options.receiverParameter }] : []
    const body = initialize(target)
    return { kind: 'function', name: functionName, parameters, rest, globals: [...target.globals], body: [
      ...target.callbacks,
      ...(derived ? [options.superHome && options.receiver.kind === 'name' ? {
        kind: 'assignment' as const, name: options.receiver.text, value: call(name('ts_runtime_invokeSuper'), [
          options.superHome, options.receiver, { kind: 'boolean', value: false }, { kind: 'spread', value: name(rest) },
        ]),
      } : { kind: 'expression' as const, expression: call(this.superConstructor(target), [
        { kind: 'spread', value: name(rest) },
      ]) }] : []), ...body,
      ...(derived && options.superHome ? [{ kind: 'return' as const, value: options.receiver }] : []),
    ] }
  }

  superConstructor(scope: Scope): Expression {
    return scope.superHome ? { kind: 'group', value: this.runtimeSuper(scope, { kind: 'string', value: '__New' }) }
      : member(name('super'), '__New')
  }

  runtimeSuper(scope: Scope, property: Expression, read = false): Expression {
    if (scope.objectHome) {
      this.context.runtime.add('reflect')
      return call(name('ts_runtime_objectSuperRead'), [scope.objectHome, scope.receiver!, property])
    }
    return call(name('ts_runtime_superMethod'), [
      scope.superHome!, scope.receiver!, property, ...(read ? [{ kind: 'boolean' as const, value: true }] : []),
    ])
  }

  runtimeSuperKey(node: ts.Expression, scope: Scope): Expression | undefined {
    if ((!scope.superHome && !scope.objectHome) ||
        (!ts.isPropertyAccessExpression(node) && !ts.isElementAccessExpression(node)) ||
        node.expression.kind !== ts.SyntaxKind.SuperKeyword) return undefined
    if (scope.objectHome) return ts.isPropertyAccessExpression(node)
      ? { kind: 'string', value: node.name.text } : this.context.expressions.lower(node.argumentExpression, scope)
    if (ts.isElementAccessExpression(node) && this.isDynamicClassKey(node.argumentExpression)) {
      return this.classKeyValue(node.argumentExpression, scope)
    }
    return { kind: 'string', value: this.classMemberName(ts.isPropertyAccessExpression(node) ? node.name : node.argumentExpression) }
  }

  runtimeSuperWrite(scope: Scope, property: Expression, value: Expression): Expression {
    if (scope.objectHome) {
      this.context.runtime.add('reflect')
      return call(name('ts_runtime_objectSuperWrite'), [
        call(name('ts_runtime_objectGetPrototype'), [scope.objectHome]), scope.receiver!, property, value,
      ])
    }
    return call(name('ts_runtime_superWrite'), [scope.superHome!, scope.receiver!, property, value])
  }

  private classField(
    node: ts.PropertyDeclaration, receiver: Expression, scope: Scope, key?: Expression, decoration?: ElementDecorators,
    backing?: Expression,
  ): Statement[] {
    if (hasModifier(node, ts.SyntaxKind.DeclareKeyword) || hasModifier(node, ts.SyntaxKind.AbstractKeyword)) return []
    const initial = node.initializer ? this.context.expressions.lower(node.initializer, scope,
      ts.isComputedPropertyName(node.name) ? this.displayName(node.name, key) : undefined) : this.context.runtimeCall('undefined', [])
    const value = decoration?.initializers
      ? call(name('ts_runtime_runDecorators'), [receiver, decoration.initializers, initial]) : initial
    this.context.runtime.add('classKey')
    const define = backing ? this.context.runtimeCall('defineField', [receiver, backing, value]) : ts.isPrivateIdentifier(node.name)
      ? this.privateOperation('Field', node.name, receiver, [value])
      : call(name('ts_runtime_classDefineField'), [receiver, key ?? { kind: 'string', value: this.classMemberName(node.name) }, value])
    return [{
      kind: 'expression', expression: define,
      source: sourcePosition(node),
    }, ...(backing && ts.isPrivateIdentifier(node.name) ? [{
      kind: 'expression' as const, expression: this.privateOperation('Install', node.name, receiver), source: sourcePosition(node),
    }] : []), ...(decoration ? [this.decoratorInitializers(receiver, decoration.extras)] : [])]
  }

  private installPrivateMethods(node: ts.ClassLikeDeclaration, receiver: Expression, isStatic: boolean): Statement[] {
    const installed = new Set<string>()
    const statements: Statement[] = []
    for (const member of node.members) {
      if ((!ts.isMethodDeclaration(member) && !ts.isAccessor(member)) || !member.body ||
          !ts.isPrivateIdentifier(member.name) || hasModifier(member, ts.SyntaxKind.StaticKeyword) !== isStatic) continue
      const key = this.context.bindings.classMember(member.name)
      if (installed.has(key)) continue
      installed.add(key)
      statements.push({
        kind: 'expression', expression: this.privateOperation('Install', member.name, receiver),
        source: sourcePosition(member.name),
      })
    }
    return statements
  }

  privateOperation(
    operation: 'Has' | 'Field' | 'Install' | 'Receiver' | 'Write',
    member: ts.PrivateIdentifier, receiver: Expression, args: readonly Expression[] = [],
  ): Expression {
    const owner = this.privateOwners.get(this.context.bindings.privateOwner(member))
    if (!owner) return unsupported(member)
    this.context.runtime.add('privateMember')
    return call(name('ts_runtime_private' + operation), [
      receiver, name(owner), { kind: 'string', value: this.context.bindings.classMember(member) }, ...args,
    ])
  }

  private classMemberName(node: ts.PropertyName | ts.Expression): string {
    const expression = ts.isComputedPropertyName(node) ? node.expression : node
    const symbol = this.wellKnownSymbol(expression)
    if (symbol === 'dispose') return 'ts_dispose'
    if (symbol === 'asyncDispose') return 'ts_async_dispose'
    if (symbol) return 'ts_runtime_symbol_' + symbol
    return this.context.bindings.classMember(classKey(node))
  }

  private displayName(node: ts.PropertyName, computedKey?: Expression): Expression {
    if (computedKey) return { kind: 'indexed', object: call(name('ts_runtime_classNameTable'), []), index: computedKey }
    const symbol = ts.isComputedPropertyName(node) && this.wellKnownSymbol(node.expression)
    return symbol ? this.symbolValue(symbol) : { kind: 'string', value: classKey(node).text }
  }

  wellKnownSymbol(node: ts.Node): string | undefined {
    if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression) &&
        this.context.bindings.isStandard(node.expression, 'Symbol') &&
        wellKnownSymbols.some(symbol => symbol === node.name.text)) return node.name.text
  }

  symbolValue(symbol: string): Expression {
    return this.context.runtimeCall('wellKnownSymbol', [{ kind: 'string', value: symbol }])
  }

  private isDynamicClassKey(node: ts.Expression): boolean {
    return !ts.isStringLiteralLike(node) && !ts.isNumericLiteral(node) && !this.wellKnownSymbol(node)
  }

  private classKeyValue(node: ts.Expression, scope: Scope): Expression {
    this.context.runtime.add('classKey')
    return call(name('ts_runtime_classKey'), [this.context.expressions.lower(node, scope)])
  }

  classBracketKey(
    node: ts.PropertyAccessExpression | ts.ElementAccessExpression, scope: Scope,
  ): Expression | undefined {
    return ts.isElementAccessExpression(node) && (this.isDynamicClassKey(node.argumentExpression) ||
        this.wellKnownSymbol(node.argumentExpression) === 'metadata')
      ? this.classKeyValue(node.argumentExpression, scope) : undefined
  }

  classAccess(node: ts.PropertyAccessExpression | ts.ElementAccessExpression, receiver: Expression): MemberValue {
    const key = ts.isPropertyAccessExpression(node) ? node.name : node.argumentExpression
    if (ts.isElementAccessExpression(node) && ts.isIdentifier(key)) return unsupported(key)
    const target = ts.isPrivateIdentifier(key) ? this.privateOperation('Receiver', key, receiver) : receiver
    return member(target, this.classMemberName(key))
  }
}
