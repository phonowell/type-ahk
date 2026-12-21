import ts from 'typescript'
import { call, member as memberExpression, name } from '../../ahk.js'
import type { Expression, RuntimeFunction, Statement } from '../../ahk.js'
import { containsSuspension } from '../suspension.js'
import { sourcePosition, unsupported } from '../diagnostic.js'
import { bindingIdentifiers } from '../hoist.js'
import { arithmeticOperators, logicalAssignment } from '../operators.js'
import { assignmentPattern, bindingPattern, unpack, type Pattern, type PatternTarget } from '../patterns.js'
import type { Scope, LoweringContext } from './context.js'
import { usesDynamicProperties } from '../values.js'

export class AssignmentLowering {
  constructor(private readonly context: Pick<LoweringContext,
    'bindings' | 'calls' | 'classes' | 'expressions' | 'members' | 'records' | 'runtime' |
    'runtimeCall' | 'statements' | 'suspension' | 'values' | 'numericUpdates'
  >) {}

  private assignmentTarget(node: ts.Identifier, scope: Scope): string {
    const target = this.context.bindings.identifier(node)
    if (scope.kind === 'local' && this.context.bindings.isModuleVariable(node)) scope.globals.add(target)
    return target
  }

  private immutableWrite(node: ts.Identifier, value: Expression): Expression {
    return this.context.runtimeCall('immutableBinding', [{ kind: 'string', value: node.text }, value])
  }

  unwrapAssignmentTarget(node: ts.Expression): ts.Expression {
    while (ts.isParenthesizedExpression(node) || ts.isNonNullExpression(node) ||
        ts.isAsExpression(node) || ts.isTypeAssertionExpression(node) || ts.isSatisfiesExpression(node)) {
      node = node.expression
    }
    return node
  }

  updateValue(node: ts.PrefixUnaryExpression | ts.PostfixUnaryExpression, scope: Scope, discard = false): Expression {
    const target = this.unwrapAssignmentTarget(node.operand)
    const increment = node.operator === ts.SyntaxKind.PlusPlusToken
    const prefix = ts.isPrefixUnaryExpression(node)
    if (ts.isIdentifier(target) && !this.context.bindings.isScriptReference(target) &&
        !this.context.bindings.isImmutableBinding(target) && this.context.numericUpdates.has(node)) {
      const binding = this.assignmentTarget(target, scope)
      const update: Expression = {
        kind: 'assign-value', name: binding, value: { kind: 'number', value: 1 }, operator: increment ? '+' : '-',
      }
      if (prefix || discard) return update
      const previous = this.context.bindings.allocate('numeric')
      return {
        kind: 'sequence',
        first: { kind: 'assign-value', name: previous, value: name(binding) },
        last: { kind: 'sequence', first: update, last: name(previous) },
      }
    }
    this.context.runtime.add('numericUpdate')
    if (ts.isIdentifier(target) && !this.context.bindings.isUnresolvableWrite(target) &&
        !this.context.bindings.isScriptReference(target) &&
        !this.context.bindings.isImmutableBinding(target)) {
      const binding = this.assignmentTarget(target, scope)
      const value = name(binding)
      const operator = increment ? '+' : '-'
      if (!prefix && !discard) {
        const previous = this.context.bindings.allocate('numeric')
        const numeric = name(previous)
        const read: Expression = {
          kind: 'conditional', test: this.context.expressions.binary('is', value, name('Float')),
          yes: value, no: call(name('ts_runtime_toNumeric'), [value]),
        }
        return {
          kind: 'sequence', first: { kind: 'assign-value', name: previous, value: read },
          last: { kind: 'sequence', first: {
            kind: 'assign-value', name: binding, value: {
              kind: 'conditional', test: this.context.expressions.binary('is', numeric, name('Float')),
              yes: this.context.expressions.binary(operator, numeric, { kind: 'number', value: 1 }),
              no: call(name('ts_runtime_stepNumeric'), [numeric, { kind: 'boolean', value: increment }]),
            },
          }, last: numeric },
        }
      }
      return { kind: 'assign-value', name: binding, value: {
        kind: 'conditional', test: this.context.expressions.binary('is', value, name('Float')),
        yes: this.context.expressions.binary(operator, value, { kind: 'number', value: 1 }),
        no: call(name('ts_runtime_stepNumeric'), [
          call(name('ts_runtime_toNumeric'), [value]), { kind: 'boolean', value: increment },
        ]),
      } }
    }
    return this.modifyTarget(target, scope, (previous, write) => {
      const numeric = this.context.bindings.allocate('numeric')
      const next = call(name('ts_runtime_stepNumeric'), [name(numeric), { kind: 'boolean', value: increment }])
      const assign = write(next)
      return {
        kind: 'sequence',
        first: { kind: 'assign-value', name: numeric, value: call(name('ts_runtime_toNumeric'), [previous]) },
        last: prefix ? assign : { kind: 'sequence', first: assign, last: name(numeric) },
      }
    })
  }

  assignValue(node: ts.BinaryExpression, scope: Scope, compound?: ts.SyntaxKind): Expression {
    const { right } = node
    const left = this.unwrapAssignmentTarget(node.left)
    const value = this.context.expressions.lower(right, scope)
    if (compound === undefined) {
      if (ts.isArrayLiteralExpression(left) || ts.isObjectLiteralExpression(left)) {
        return this.unpackAssignment(left, value, scope)
      }
      return this.writeTarget(left, value, scope)
    }
    const logical = logicalAssignment.get(compound)
    const operation = arithmeticOperators.get(compound)
    if ((operation === '+' || operation === '-' || operation === '*') &&
        ts.isIdentifier(left) && !this.context.bindings.isScriptReference(left) &&
        !this.context.bindings.isImmutableBinding(left) && this.context.numericUpdates.has(node)) {
      return { kind: 'assign-value', name: this.assignmentTarget(left, scope), value, operator: operation }
    }
    if ((operation === '+' || operation === '-' || operation === '*') &&
        ts.isIdentifier(left) && !this.context.bindings.isUnresolvableWrite(left) &&
        !this.context.bindings.isScriptReference(left) &&
        !this.context.bindings.isImmutableBinding(left) &&
        this.context.values.kind(node.left) === 'number' && this.context.values.kind(right) === 'number' &&
        (value.kind === 'number' || value.kind === 'name')) {
      const binding = this.assignmentTarget(left, scope)
      const previous = name(binding)
      const expression = this.context.expressions
      const isFloat = (operand: Expression) => expression.binary('is', operand, name('Float'))
      return { kind: 'assign-value', name: binding, value: {
        kind: 'conditional', test: value.kind === 'number' ? isFloat(previous)
          : expression.binary('&&', isFloat(previous), isFloat(value)),
        yes: expression.binary(operation, previous, value),
        no: this.context.runtimeCall('arithmetic', [{ kind: 'string', value: operation }, previous, value]),
      } }
    }
    return this.modifyTarget(left, scope, (previous, write) => {
      if (logical) {
        const check = logical === '??=' ? this.context.expressions.isNullish(previous) : this.context.runtimeCall('truthy', [previous])
        const updated = write(value)
        return {
          kind: 'conditional', test: check,
          yes: logical === '||=' ? previous : updated,
          no: logical === '||=' ? updated : previous,
        }
      }
      const operator = arithmeticOperators.get(compound)
      if (!operator) return unsupported(node.operatorToken)
      return write(this.context.runtimeCall('arithmetic', [{ kind: 'string', value: operator }, previous, value]))
    })
  }

  private modifyTarget(
    left: ts.Expression, scope: Scope,
    modify: (current: Expression, write: (value: Expression) => Expression) => Expression,
  ): Expression {
    const prepare: Expression[] = []
    const cache = (value: Expression) => {
      const temporary = this.context.bindings.allocate('assignment')
      prepare.push({ kind: 'assign-value', name: temporary, value })
      return name(temporary)
    }
    let target: Expression
    let update: (value: Expression) => Expression
    const namespace = ts.isPropertyAccessExpression(left) && this.context.bindings.namespaceMember(left, true)
    const property = this.context.classes.runtimeSuperKey(left, scope)
    if (property !== undefined) {
      const home = property.kind !== 'string' && scope.receiver && scope.receiver.kind !== 'name'
        ? { ...scope, receiver: cache(scope.receiver) } : scope
      const key = property.kind === 'string' ? property : cache(property)
      target = this.context.classes.runtimeSuper(home, key)
      update = (value) => this.context.classes.runtimeSuperWrite(home, key, value)
    } else if (ts.isIdentifier(left) || namespace) {
      const identifier = namespace || left as ts.Identifier
      if (this.context.bindings.isScriptReference(identifier)) {
        target = this.context.expressions.scriptAccess(identifier, 'Read')
        update = (value) => this.context.expressions.scriptAccess(identifier, 'Write', [value])
      } else if (this.context.bindings.isUnresolvableWrite(identifier)) {
        target = this.context.expressions.unboundName(identifier)
        update = (value) => this.context.expressions.unboundName(identifier, [value])
      } else {
        const id = this.assignmentTarget(identifier, scope)
        target = name(id)
        update = (value) => this.context.bindings.isImmutableBinding(identifier)
          ? this.immutableWrite(identifier, value) : { kind: 'assign-value', name: id, value }
      }
    } else if (ts.isPropertyAccessExpression(left) || ts.isElementAccessExpression(left)) {
      const kind = ts.isPropertyAccessExpression(left) && ts.isPrivateIdentifier(left.name)
        ? 'instance' : this.context.values.kind(left.expression)
      const object = this.context.expressions.lower(left.expression, scope)
      const receiver = object.kind === 'name' && object.text === 'super' ? object : cache(object)
      const errorKey = kind === 'error' && this.context.calls.errorMember(left)
      if (kind === 'instance' && this.context.members.isArraySubclassSlot(left)) {
        if (this.context.members.isArrayLength(left)) {
          this.context.runtime.add('arrayFactory')
          target = call(name('Float'), [this.context.runtimeCall('arraySize', [receiver])])
          update = (value) => call(name('ts_runtime_setArrayLength'), [receiver, value])
        } else if (ts.isElementAccessExpression(left)) {
          const index = cache(this.context.expressions.lower(left.argumentExpression, scope))
          target = this.context.runtimeCall('arrayGet', [receiver, index])
          update = (value) => this.context.runtimeCall('arraySet', [receiver, index, value])
        } else return unsupported(left)
      } else if (kind === 'instance' || kind === 'constructor') {
        const computed = this.context.classes.classBracketKey(left, scope)
        if (computed) {
          const key = cache(computed)
          target = call(name('ts_runtime_classRead'), [receiver, key])
          update = (value) => call(name('ts_runtime_classWrite'), [receiver, key, value])
        } else {
          const access = this.context.classes.classAccess(left, receiver)
          const privateName = ts.isPropertyAccessExpression(left) && ts.isPrivateIdentifier(left.name)
            ? left.name : undefined
          if (privateName) {
            const member = memberExpression(cache(access.object), access.property)
            target = this.context.bindings.isMethod(privateName)
              ? this.context.members.readClassMethod(member) : member
            update = (value) => this.context.classes.privateOperation('Write', privateName, receiver, [value])
          } else if (receiver.kind === 'name' && receiver.text === 'super') {
            target = access
            update = (value) => ({ kind: 'member-write', target: access, value })
          } else {
            this.context.runtime.add('classKey')
            const key: Expression = { kind: 'string', value: access.property }
            target = call(name('ts_runtime_classRead'), [receiver, key])
            update = (value) => call(name('ts_runtime_classWrite'), [receiver, key, value])
          }
        }
      } else if (errorKey) {
        target = this.context.calls.errorOperation('errorProperty', [receiver, errorKey])
        update = (value) => this.context.calls.errorOperation('errorSet', [receiver, errorKey, value])
      } else if (usesDynamicProperties(kind)) {
        const rawKey = cache(this.context.members.dynamicKey(left, scope))
        const key = cache(this.context.members.checkedDynamicKey(receiver, rawKey))
        target = this.context.members.dynamicOperation('Read', [receiver, key])
        update = (value) => this.context.members.dynamicOperation('Write', [receiver, key, value])
      } else if (kind === 'record') {
        const field = this.context.records.recordField(left, receiver, scope)
        const index = field.target.index.kind === 'string' ? field.target.index : cache(field.target.index)
        const slot = { ...field.target, index }
        target = field.optional ? this.context.runtimeCall('optionalField', [receiver, index]) : slot
        update = (value) => ({ kind: 'indexed-write', target: slot, value })
      } else if (kind === 'array' && this.context.members.isArrayLength(left)) {
        this.context.runtime.add('arrayFactory')
        target = call(name('Float'), [this.context.runtimeCall('arraySize', [receiver])])
        update = (value) => call(name('ts_runtime_setArrayLength'), [receiver, value])
      } else if (kind === 'array' && ts.isElementAccessExpression(left) && this.context.values.kind(left.argumentExpression) === 'number') {
        const index = cache(this.context.expressions.lower(left.argumentExpression, scope))
        target = this.context.runtimeCall('arrayGet', [receiver, index])
        update = (value) => this.context.runtimeCall('arraySet', [receiver, index, value])
      } else if (kind === 'byte-array' && ts.isElementAccessExpression(left) &&
          this.context.values.kind(left.argumentExpression) === 'number') {
        this.context.runtime.add('byteArray')
        const index = cache(this.context.expressions.lower(left.argumentExpression, scope))
        target = call(memberExpression(receiver, 'Read'), [index])
        update = (value) => call(memberExpression(receiver, 'Write'), [index, value])
      } else {
        const rawKey = cache(this.context.members.dynamicKey(left, scope))
        const key = cache(this.context.members.checkedDynamicKey(receiver, rawKey))
        target = this.context.members.dynamicOperation('Read', [receiver, key])
        update = (value) => this.context.members.dynamicOperation('Write', [receiver, key, value])
      }
    } else return unsupported(left)
    const old = this.context.bindings.allocate('previous')
    const result: Expression = {
      kind: 'sequence', first: { kind: 'assign-value', name: old, value: target },
      last: modify(name(old), update),
    }
    return prepare.reduceRight<Expression>((last, first) => ({ kind: 'sequence', first, last }), result)
  }

  writeTarget(
    node: ts.Expression, value: Expression, scope: Scope, prepare = (value: Expression) => value,
  ): Expression {
    node = this.unwrapAssignmentTarget(node)
    if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
      const field = this.context.members.symbolProperty(node)
      if (field) return { kind: 'indexed-write', target: field, value }
    }
    if (scope.superHome && ts.isElementAccessExpression(node) && node.expression.kind === ts.SyntaxKind.SuperKeyword) {
      return call(name('ts_runtime_computedSuperWrite'), [
        scope.superHome, prepare(scope.receiver!), prepare(this.context.expressions.lower(node.argumentExpression, scope)), value,
      ])
    }
    const property = this.context.classes.runtimeSuperKey(node, scope)
    if (property !== undefined) return this.context.classes.runtimeSuperWrite(scope, prepare(property), value)
    if (ts.isPropertyAccessExpression(node)) {
      if (ts.isPrivateIdentifier(node.name)) {
        return this.context.classes.privateOperation('Write', node.name, prepare(this.context.expressions.lower(node.expression, scope)), [value])
      }
      const member = this.context.bindings.namespaceMember(node, true)
      if (member) return this.writeTarget(member, value, scope, prepare)
    }
    if (ts.isIdentifier(node)) {
      if (scope.argumentsObject?.kind === 'name' && this.context.bindings.isImplicitArguments(node))
        return { kind: 'assign-value', name: scope.argumentsObject.text, value }
      if (this.context.bindings.isScriptReference(node) || this.context.bindings.isStandard(node, node.text) ||
          this.context.bindings.isGlobalThis(node) || this.context.bindings.isUndefined(node)) return this.context.expressions.scriptAccess(node, 'Write', [value])
      if (this.context.bindings.isUnresolvableWrite(node)) return this.context.expressions.unboundName(node, [value])
      const declaration = this.context.bindings.lexicalDeclaration(node)
      const immutable = this.context.bindings.isImmutableBinding(node)
      if (declaration && declaration.getSourceFile() === node.getSourceFile() && node.pos < declaration.end) {
        // Evaluate the RHS before checking the current activation, including
        // closures declared before the binding but invoked after initialization.
        const target = this.assignmentTarget(node, scope)
        const temporary = this.context.bindings.allocate('assigned')
        const saved = name(temporary)
        return {
          kind: 'sequence', first: { kind: 'assign-value', name: temporary, value },
          last: {
            kind: 'conditional', test: call(name('IsSet'), [name(target)]),
            yes: immutable ? this.immutableWrite(node, saved) : { kind: 'assign-value', name: target, value: saved },
            no: this.context.expressions.unboundName(node),
          },
        }
      }
      if (immutable) return this.immutableWrite(node, value)
      return { kind: 'assign-value', name: this.assignmentTarget(node, scope), value }
    }
    if (ts.isElementAccessExpression(node) &&
        this.context.values.kind(node.expression) === 'byte-array' &&
        this.context.values.kind(node.argumentExpression) === 'number') {
      this.context.values.require(node.argumentExpression, 'number')
      this.context.runtime.add('byteArray')
      const receiver = prepare(this.context.expressions.lower(node.expression, scope))
      const index = prepare(this.context.expressions.lower(node.argumentExpression, scope))
      return call(memberExpression(receiver, 'Write'), [index, value])
    }
    if (ts.isElementAccessExpression(node) &&
        (this.context.values.kind(node.expression) === 'array' || this.context.members.isArraySubclassSlot(node)) &&
        this.context.values.kind(node.argumentExpression) === 'number' && !this.context.members.isArrayLength(node)) {
      return this.context.runtimeCall('arraySet', [...this.context.members.arrayIndex(node, scope).map(prepare), value])
    }
    if (ts.isElementAccessExpression(node) || ts.isPropertyAccessExpression(node)) {
      const kind = this.context.values.kind(node.expression)
      const object = this.context.expressions.lower(node.expression, scope)
      const receiver = object.kind === 'name' && object.text === 'super' ? object : prepare(object)
      const native = ts.isPropertyAccessExpression(node) ? this.context.bindings.nativeMember(node) : undefined
      if (native?.kind === 'value') {
        return { kind: 'member-write', target: memberExpression(receiver, native.name), value }
      }
      const errorKey = kind === 'error' && this.context.calls.errorMember(node)
      if (errorKey) return this.context.calls.errorOperation('errorSet', [receiver, errorKey, value])
      if (kind === 'record' && ts.isElementAccessExpression(node) && !ts.isStringLiteralLike(node.argumentExpression)) {
        return this.context.members.dynamicOperation('Write', [receiver, prepare(this.context.members.dynamicKey(node, scope)), value])
      }
      if (kind !== 'record' && kind !== 'instance' && kind !== 'constructor' &&
          !(kind === 'array' && this.context.members.isArrayLength(node))) {
        const key = prepare(this.context.members.dynamicKey(node, scope))
        if (receiver.kind !== 'name') return this.context.members.dynamicOperation('Write', [receiver, key, value])
        const saved = this.context.bindings.allocate('member_receiver')
        return {
          kind: 'sequence', first: { kind: 'assign-value', name: saved, value: receiver },
          last: this.context.members.dynamicOperation('Write', [name(saved), key, value]),
        }
      }
      if ((kind === 'array' || this.context.members.isArraySubclassSlot(node)) && this.context.members.isArrayLength(node)) {
        this.context.runtime.add('arrayFactory')
        return call(name('ts_runtime_setArrayLength'), [receiver, value])
      }
      if (kind === 'instance' || kind === 'constructor') {
        const key = this.context.classes.classBracketKey(node, scope)
        if (key) return call(name('ts_runtime_classWrite'), [receiver, prepare(key), value])
        const target = this.context.classes.classAccess(node, receiver)
        if (receiver.kind === 'name' && receiver.text === 'super') return { kind: 'member-write', target, value }
        this.context.runtime.add('classKey')
        return call(name('ts_runtime_classWrite'), [receiver, { kind: 'string', value: target.property }, value])
      }
      this.context.values.require(node.expression, 'record')
      const { target } = this.context.records.recordField(node, receiver, scope)
      return { kind: 'indexed-write', target: { ...target, index: prepare(target.index) }, value }
    }
    return unsupported(node)
  }

  unpackBinding(
    node: ts.BindingName, value: Expression, scope: Scope,
  ): Statement[] {
    return this.lowerBindingPattern(node, value, scope, (target, value) => {
      return this.context.statements.initializeBinding(this.context.bindings.identifier(target), value, scope)
    })
  }

  lowerBindingPattern(
    node: ts.BindingName, value: Expression, scope: Scope,
    write: (target: ts.Identifier, value: Expression) => Statement,
  ): Statement[] {
    const statements: Statement[] = []
    type Operations = Parameters<typeof unpack>[2]
    const operations = (body: Statement[]): Operations => ({
      ...this.patternOperations(scope),
      cache: (value) => {
        const name = this.context.bindings.allocate('pattern')
        body.push({ kind: 'declaration', scope: scope.kind, name, value })
        return name
      },
      write: (target, value) => {
        if (!ts.isIdentifier(target)) return unsupported(target)
        body.push(write(target, value))
      },
      effect: (expression) => { body.push({ kind: 'expression', expression }) },
      iterate: (pattern, value, consume) => {
        this.context.runtime.add('patternIterator')
        const cursor = this.context.bindings.allocate('pattern_iterator')
        const error = this.context.bindings.allocate('pattern_error')
        const close = memberExpression(name(cursor), 'Close')
        const items: Statement[] = []
        consume(name(cursor), operations(items))
        body.push({
          kind: 'declaration', scope: scope.kind, name: cursor,
          value: call(name('ts_runtime_PatternIterator'), [value]), source: sourcePosition(pattern),
        }, {
          kind: 'try', body: items, catch: {
            binding: error, body: [{ kind: 'expression', expression: call(close, [name(error)]) }],
          },
        }, { kind: 'expression', expression: call(close, []) })
      },
    })
    unpack(bindingPattern(node), value, operations(statements))
    return statements
  }

  unpackAssignment(node: ts.Expression, value: Expression, scope: Scope): Expression {
    return this.patternExpression(assignmentPattern(node), value, scope)
  }

  suspensionBinding(
    node: ts.BindingName, value: Expression, scope: Scope, blockScoped: boolean,
    then: (resumed: Scope) => Statement[],
  ): Statement[] {
    if (!containsSuspension(node, this.context.suspension.suspensionKind(scope))) {
      const declarations = blockScoped ? this.unpackBinding(node, value, scope) : this.context.statements.bindVar(node, value, scope)
      return [...declarations, ...then(scope)]
    }
    const declarations: Statement[] = blockScoped ? bindingIdentifiers(node)
      .map((identifier) => this.context.bindings.identifier(identifier))
      .filter((binding) => !scope.module?.bindings.has(binding) && !scope.sharedBindings?.has(binding))
      .map((name) => ({ kind: 'declaration', scope: scope.kind, name })) : []
    const pattern = bindingPattern(node)
    return [...declarations, ...this.context.suspension.suspensionExpression(scope, (phase) =>
      this.patternExpression(pattern, value, phase, (target, value, scope) => {
        if (!ts.isIdentifier(target)) return unsupported(target)
        if (!blockScoped) target = this.context.bindings.varInitializerTarget(target)
        if (this.context.bindings.isScriptBinding(target)) return this.context.expressions.scriptAccess(target, 'Write', [value])
        return { kind: 'assign-value', name: this.assignmentTarget(target, scope), value }
      }), (result, resumed) => [this.context.statements.expressionEffect(node, result, resumed), ...then(resumed)])]
  }

  private patternExpression(
    pattern: Pattern, value: Expression, scope: Scope,
    write: (
      target: PatternTarget, value: Expression, scope: Scope, prepare: (part: Expression) => Expression,
    ) => Expression = (target, value, scope, prepare) => this.writeTarget(target, value, scope, prepare),
  ): Expression {
    const assignments: Expression[] = []
    type Operations = Parameters<typeof unpack>[2]
    const operations = (body: Expression[], targetScope: Scope): Operations => {
      const cache = (value: Expression) => {
        const name = this.context.bindings.allocate('pattern')
        body.push({ kind: 'assign-value', name, value })
        return name
      }
      return {
        ...this.patternOperations(targetScope), cache,
        write: (target, value) => {
          const assignment = write(target, value, targetScope, (part) => name(cache(part)))
          body.push(assignment)
        },
        effect: (value) => { body.push(value) },
        iterate: (pattern, value, consume) => {
          const cursor = this.context.bindings.allocate('pattern_iterator')
          const effects: Expression[] = []
          const sites = targetScope.suspensionSites
          this.context.runtime.add('patternIterator')
          if (sites) {
            consume(name(cursor), operations(effects, targetScope))
            const placeholder = name('')
            sites.set(placeholder, {
              kind: 'iterator', source: sourcePosition(pattern), cursor, operand: value,
              body: effects.reduceRight<Expression>((last, first) => ({ kind: 'sequence', first, last }),
                { kind: 'boolean', value: false }),
            })
            body.push(placeholder)
            return
          }
          const closure = this.context.bindings.allocate('unpack')
          const inner: Scope = {
            kind: 'local', globals: new Set(), callbacks: [],
            ...(targetScope.receiver && { receiver: targetScope.receiver }),
            ...(targetScope.superHome && { superHome: targetScope.superHome }),
            ...(targetScope.objectHome && { objectHome: targetScope.objectHome }),
          }
          consume(name(cursor), operations(effects, inner))
          targetScope.callbacks.push({
            kind: 'function', name: closure, parameters: [{ name: cursor }], globals: [...inner.globals],
            body: [...inner.callbacks, ...effects.map((expression) => this.context.statements.expressionEffect(pattern, expression, inner))],
          })
          body.push(call(name('ts_runtime_unpackIterable'), [value, { kind: 'bind', name: closure }]))
        },
      }
    }
    const use = operations(assignments, scope)
    const result = name(use.cache(value))
    unpack(pattern, result, use)
    return assignments.reduceRight<Expression>((last, first) => ({ kind: 'sequence', first, last }), result)
  }

  private patternOperations(scope: Scope) {
    return {
      runtime: (helper: RuntimeFunction, args: Expression[]) => this.context.runtimeCall(helper, args),
      key: (node: ts.PropertyName) => this.context.records.propertyKey(node, scope),
      property: (source: Expression, key: Expression): Expression => {
        this.context.runtime.add('dynamicDispatch')
        return call(name('ts_runtime_dynamicRead'), [source, key])
      },
      withDefault: (value: Expression, initializer: ts.Expression): Expression => {
        const cached = this.context.bindings.allocate('default')
        return {
          kind: 'sequence', first: { kind: 'assign-value', name: cached, value },
          last: {
            kind: 'conditional', test: this.context.expressions.binary('==', name(cached), this.context.runtimeCall('undefined', [])),
            yes: this.context.expressions.lower(initializer, scope), no: name(cached),
          },
        }
      },
    }
  }
}
