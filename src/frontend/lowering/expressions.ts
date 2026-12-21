import { evalTemplateCache } from '../literal-functions.js'
import ts from 'typescript'
import { call, name } from '../../ahk.js'
import type { Expression } from '../../ahk.js'
import { typedArrays } from '../../typed-arrays.js'
import { binaryStorageConstructors } from '../../binary-storage.js'
import { keyedConstructors } from '../../keyed-collections.js'
import { fail, unsupported } from '../diagnostic.js'
import { functionLength } from './function-syntax.js'
import { arithmeticOperators, compoundOperators, logicalAssignment, relationalOperators, type ArithmeticOperator, type Operator } from '../operators.js'
import { prepareRegExp, prepareRegExpPattern, type CharacterSetPattern, type MatcherData } from '../regexp.js'
import type { Scope, LoweringContext } from './context.js'
import { numberConstants } from './builtins.js'
import { mathConstants } from '../../math-intrinsics.js'
import { usesDynamicDispatch } from '../values.js'
import { uriGlobals } from '../../uri.js'
import type { FunctionSource } from '../literal-functions.js'

function isSimpleOperand(value: Expression): boolean {
  return value.kind === 'name' || value.kind === 'number' || value.kind === 'boolean' || value.kind === 'string'
}

function isPlainArithmetic(value: Expression): boolean {
  if (isSimpleOperand(value)) return value.kind !== 'name' || value.text !== ''
  if (value.kind === 'unary') return isPlainArithmetic(value.operand)
  return value.kind === 'binary' && (value.operator === '+' || value.operator === '-' || value.operator === '*') &&
    isPlainArithmetic(value.left) && isPlainArithmetic(value.right)
}

export class ExpressionLowering {
  constructor(private readonly context: Pick<LoweringContext,
    'assignments' | 'bindings' | 'calls' | 'classes' | 'functions' | 'members' | 'namespaces' | 'records' | 'project' |
    'runtime' | 'runtimeCall' | 'values' | 'numericUpdates' | 'literalFunctions'
  >) {}

  literalValue(value: string | number | undefined, node: ts.Node): Expression {
    if (typeof value === 'string') return { kind: 'string', value }
    if (typeof value === 'number' && Number.isFinite(value)) return { kind: 'number', value }
    return unsupported(node)
  }

  lower(node: ts.Expression, scope: Scope, bindingName?: Expression): Expression {
    if (scope.suspensionSites && (ts.isAwaitExpression(node) || ts.isYieldExpression(node))) {
      const placeholder = name('')
      scope.suspensionSites.set(placeholder, {
        kind: 'suspend', node,
        operand: node.expression ? this.lower(node.expression, scope) : this.context.runtimeCall('undefined', []),
      })
      return placeholder
    }
    if (ts.isParenthesizedExpression(node) || ts.isNonNullExpression(node)) return this.lower(node.expression, scope, bindingName)
    if (ts.isAsExpression(node) || ts.isTypeAssertionExpression(node)) {
      const inner = node.expression
      if (this.context.values.isNever(node)) return this.lower(inner, scope, bindingName)
      if (ts.isIdentifier(inner) && this.context.bindings.isCatchBinding(inner)) {
        return name(this.context.bindings.identifier(inner))
      }
      const from = this.context.values.kind(inner)
      const to = this.context.values.kind(node)
      if (to !== from && from !== 'opaque' && to !== 'opaque') return unsupported(node)
      return this.lower(inner, scope, bindingName)
    }
    if (ts.isSatisfiesExpression(node) || ts.isExpressionWithTypeArguments(node)) return this.lower(node.expression, scope, bindingName)
    if (ts.isMetaProperty(node)) {
      if (node.keywordToken === ts.SyntaxKind.NewKeyword) return scope.newTarget ?? this.context.runtimeCall('undefined', [])
      const index = this.context.project.indices.get(node.getSourceFile())
      if (index === undefined) return unsupported(node)
      return this.context.runtimeCall('importMeta', [{ kind: 'number', value: index }])
    }
    if (ts.isOptionalChain(node)) return this.context.members.chain(node, scope, (value) => value)
    if (node.kind === ts.SyntaxKind.ThisKeyword) return scope.receiver ?? this.context.runtimeCall('undefined', [])
    if (node.kind === ts.SyntaxKind.SuperKeyword) return scope.receiver ? name('super') : unsupported(node)
    if (node.kind === ts.SyntaxKind.NullKeyword) return this.context.runtimeCall('null', [])
    if (ts.isRegularExpressionLiteral(node)) {
      return this.regexpLiteral(prepareRegExp(node))
    }
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return this.stringValue(node)
    if (ts.isTemplateExpression(node)) return this.template(node, scope)
    if (ts.isTaggedTemplateExpression(node)) return this.taggedTemplate(node, scope)
    if (ts.isNumericLiteral(node)) {
      const value = Number(node.text)
      if (value === Infinity) return this.numberConstant('positiveInfinity')
      return { kind: 'number', value }
    }
    if (ts.isBigIntLiteral(node)) {
      const digits = BigInt(node.text.slice(0, -1).replaceAll('_', '')).toString()
      return this.bigInteger(digits)
    }
    if (node.kind === ts.SyntaxKind.TrueKeyword || node.kind === ts.SyntaxKind.FalseKeyword) {
      return { kind: 'boolean', value: node.kind === ts.SyntaxKind.TrueKeyword }
    }
    if (ts.isArrayLiteralExpression(node)) {
      this.context.values.require(node, 'array')
      return this.context.calls.arrayElements(node.elements, scope)
    }
    if (ts.isObjectLiteralExpression(node)) return this.context.records.record(node, scope)
    if (ts.isClassExpression(node)) return this.context.classes.runtimeClass(node, scope, bindingName)
    if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
      const property = ts.isPropertyAccessExpression(node) ? node.name.text
        : ts.isStringLiteralLike(node.argumentExpression) ? node.argumentExpression.text : undefined
      if (property && ts.isIdentifier(node.expression) && this.context.bindings.isStandard(node.expression, 'Math')) {
        const constant = mathConstants.get(property)
        if (constant !== undefined) return { kind: 'number', value: constant }
      }
      if (property === 'BYTES_PER_ELEMENT' && ts.isIdentifier(node.expression) &&
          this.context.bindings.isStandard(node.expression, node.expression.text)) {
        const format = typedArrays[node.expression.text as keyof typeof typedArrays]
        if (format) return { kind: 'number', value: format.bytes }
      }
      const symbol = this.context.classes.wellKnownSymbol(node)
      if (symbol) return this.context.classes.symbolValue(symbol)
      const symbolProperty = this.context.members.symbolProperty(node)
      if (symbolProperty) return symbolProperty
      const prototype = this.context.values.builtInPrototype(node)
      if (prototype && keyedConstructors.has(prototype)) {
        const constructor = this.context.runtimeCall('keyedIntrinsic', [{ kind: 'string', value: prototype }])
        return this.context.members.dynamicOperation('Read', [constructor, { kind: 'string', value: 'prototype' }])
      }
      if (prototype && binaryStorageConstructors.has(prototype)) {
        const intrinsic = this.context.runtimeCall('binaryIntrinsic', [{ kind: 'string', value: prototype }])
        return this.context.members.dynamicOperation('Read', [intrinsic, { kind: 'string', value: 'prototype' }])
      }
      if (prototype === 'Date' || prototype === 'Promise' || prototype === 'RegExp') {
        const helper = { Date: 'dateIntrinsic', Promise: 'promiseIntrinsic', RegExp: 'regexpIntrinsic' } as const
        const intrinsic = this.context.runtimeCall(helper[prototype], [])
        return this.context.members.dynamicOperation('Read', [intrinsic, { kind: 'string', value: 'prototype' }])
      }
      if (prototype === 'Object' || prototype === 'String' || prototype === 'Array' || prototype === 'Symbol') {
        const constructor = { Object: 'objectIntrinsic', String: 'stringIntrinsic', Array: 'arrayIntrinsic', Symbol: 'symbolIntrinsic' } as const
        const intrinsic = this.context.runtimeCall(constructor[prototype], [])
        return this.context.members.dynamicOperation('Read', [intrinsic, { kind: 'string', value: 'prototype' }])
      }
      if (prototype && Object.hasOwn(typedArrays, prototype)) {
        const intrinsic = this.context.runtimeCall('typedArrayIntrinsic', [{ kind: 'string', value: prototype }])
        return this.context.members.dynamicOperation('Read', [intrinsic, { kind: 'string', value: 'prototype' }])
      }
      if (prototype === 'Number' || prototype === 'Boolean') {
        const constructor = this.context.runtimeCall('scalarIntrinsic', [{ kind: 'string', value: prototype }])
        return this.context.members.dynamicOperation('Read', [constructor, { kind: 'string', value: 'prototype' }])
      }
      if (prototype === 'BigInt') {
        return this.context.members.dynamicOperation('Read', [this.context.runtimeCall('bigintIntrinsic', []),
          { kind: 'string', value: 'prototype' }])
      }
      if (prototype) {
        this.context.runtime.add('objectPrototype')
        return call(name('ts_runtime_builtInPrototype'), [{ kind: 'string', value: prototype }])
      }
      if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression) &&
          this.context.bindings.isStandard(node.expression, 'Number')) {
        if (node.name.text === 'NaN') return this.numberConstant('nan')
        if (node.name.text === 'POSITIVE_INFINITY') return this.numberConstant('positiveInfinity')
        if (node.name.text === 'NEGATIVE_INFINITY') return this.numberConstant('negativeInfinity')
        const constant = numberConstants.get(node.name.text)
        if (constant !== undefined) return { kind: 'number', value: constant }
        return this.context.members.dynamicOperation('Read', [this.lower(node.expression, scope), this.context.members.dynamicKey(node, scope)])
      }
      const superKey = this.context.classes.runtimeSuperKey(node, scope)
      if (superKey) {
        let reference: ts.Expression = node
        while (ts.isParenthesizedExpression(reference.parent)) reference = reference.parent
        const parent = reference.parent
        const invoke = ts.isCallExpression(parent) && parent.expression === reference ||
          ts.isTaggedTemplateExpression(parent) && parent.tag === reference
        return this.context.classes.runtimeSuper(scope, superKey, !invoke)
      }
      if (ts.isIdentifier(node.expression) && this.context.bindings.isStandard(node.expression, 'Reflect')) {
        return this.context.members.dynamicOperation('Read', [this.lower(node.expression, scope), this.context.members.dynamicKey(node, scope)])
      }
      const member = ts.isPropertyAccessExpression(node) && this.context.bindings.namespaceMember(node)
      const constant = this.context.bindings.enumConstant(node)
      if (constant !== undefined) return this.literalValue(constant, node)
      return member ? this.reference(member) : this.context.members.readMember(node, scope, this.lower(node.expression, scope))
    }
    if (ts.isIdentifier(node)) {
      if (scope.argumentsObject && this.context.bindings.isImplicitArguments(node)) return scope.argumentsObject
      return this.reference(node)
    }
    if (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) return this.context.functions.callback(node, scope, bindingName)
    if (ts.isCallExpression(node)) return this.context.calls.lower(node, scope)
    if (ts.isNewExpression(node)) {
      const generated = this.staticFunction(node, scope)
      if (generated) return generated
      const regexp = this.staticRegExp(node, node.expression)
      if (regexp) return regexp
      const constructorName = ts.isIdentifier(node.expression) ? node.expression
        : ts.isPropertyAccessExpression(node.expression) ? this.context.bindings.namespaceMember(node.expression) : undefined
      if (constructorName) {
        if (this.context.bindings.isScriptReference(constructorName)) {
          return this.context.runtimeCall('construct', [
            this.scriptAccess(constructorName, 'Read'), ...this.context.calls.arguments(node, scope),
          ])
        }
        if (this.context.bindings.isRuntimeUnbound(constructorName)) return this.unboundName(constructorName)
      }
      const native = constructorName && this.context.bindings.native(constructorName)
      if (native?.kind === 'constructor') {
        return call(name(native.name), this.context.calls.arguments(node, scope, native))
      }
      if (constructorName && (['ArrayBuffer', 'DataView'].includes(constructorName.text) || Object.hasOwn(typedArrays, constructorName.text)) &&
          this.context.bindings.isStandard(constructorName, constructorName.text)) {
        return call(this.context.calls.byteStorageClass(constructorName.text), this.context.calls.arguments(node, scope))
      }
      const errorClass = this.context.calls.errorClass(node.expression)
      if (errorClass) return this.context.calls.errorOperation('createError', [errorClass, ...this.context.calls.arguments(node, scope)])
      if (ts.isIdentifier(node.expression) && this.context.bindings.isStandard(node.expression, 'Object')) {
        return this.context.runtimeCall('objectConvert', this.context.calls.arguments(node, scope))
      }
      if (ts.isIdentifier(node.expression) && this.context.bindings.isStandard(node.expression, 'SharedArrayBuffer')) {
        return call(this.context.calls.sharedBufferClass(), this.context.calls.arguments(node, scope))
      }
      if (ts.isIdentifier(node.expression) && this.context.bindings.isStandard(node.expression, 'String')) {
        this.context.runtime.add('stringOperations')
        return call(name('ts_runtime_BoxedString'), this.context.calls.arguments(node, scope))
      }
      if (ts.isIdentifier(node.expression) && (node.expression.text === 'Map' || node.expression.text === 'Set') &&
          this.context.bindings.isStandard(node.expression, node.expression.text)) {
        this.context.runtime.add('keyedCollections')
        return call(name(node.expression.text === 'Map' ? 'ts_runtime_JSMap' : 'ts_runtime_JSSet'), this.context.calls.arguments(node, scope))
      }
      if (ts.isIdentifier(node.expression) && this.context.bindings.isStandard(node.expression, 'Array')) {
        this.context.runtime.add('arrayFactory')
        return call(name('ts_runtime_arrayCreate'), this.context.calls.arguments(node, scope))
      }
      const args = this.context.calls.arguments(node, scope)
      const constructor = this.lower(node.expression, scope)
      if (constructor.kind !== 'name' || !args.length) return this.context.runtimeCall('construct', [constructor, ...args])
      const saved = this.context.bindings.allocate('constructor_target')
      return {
        kind: 'sequence', first: { kind: 'assign-value', name: saved, value: constructor },
        last: this.context.runtimeCall('construct', [name(saved), ...args]),
      }
    }
    if (ts.isVoidExpression(node)) {
      return {
        kind: 'sequence', first: this.lower(node.expression, scope),
        last: this.context.runtimeCall('undefined', []),
      }
    }
    if (ts.isDeleteExpression(node)) {
      const target = this.context.assignments.unwrapAssignmentTarget(node.expression)
      if (ts.isIdentifier(target) && this.context.bindings.isScriptReference(target)) return this.scriptAccess(target, 'Delete')
      if (!ts.isPropertyAccessExpression(target) && !ts.isElementAccessExpression(target)) {
        if (ts.isIdentifier(target)) return unsupported(target)
        return { kind: 'sequence', first: this.lower(target, scope), last: { kind: 'boolean', value: true } }
      }
      if (target.expression.kind === ts.SyntaxKind.SuperKeyword && scope.receiver) {
        this.context.runtime.add('dynamicDelete')
        const args = [scope.receiver]
        if (ts.isElementAccessExpression(target)) args.push(this.lower(target.argumentExpression, scope))
        return call(name('ts_runtime_deleteSuper'), args)
      }
      const kind = this.context.values.kind(target.expression)
      if (kind !== 'record') {
        return this.context.runtimeCall('dynamicDelete', [this.lower(target.expression, scope), this.context.members.dynamicKey(target, scope)])
      }
      const { target: field } = this.context.records.recordField(target, this.lower(target.expression, scope), scope)
      return this.context.runtimeCall('recordDelete', [field.object, field.index])
    }
    if (ts.isTypeOfExpression(node)) {
      const target = this.context.assignments.unwrapAssignmentTarget(node.expression)
      if (ts.isIdentifier(target) && this.context.bindings.isScriptReference(target)) return this.scriptAccess(target, 'TypeOf')
      if (ts.isIdentifier(target) && this.context.bindings.isRuntimeUnbound(target)) {
        return { kind: 'string', value: 'undefined' }
      }
      this.context.runtime.add('typeOf')
      return call(name('ts_runtime_typeOfOperator'), [this.lower(node.expression, scope)])
    }
    if (ts.isConditionalExpression(node)) {
      return {
        kind: 'conditional', test: this.truthy(node.condition, scope),
        yes: this.lower(node.whenTrue, scope), no: this.lower(node.whenFalse, scope),
      }
    }
    if ((ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node)) &&
        (node.operator === ts.SyntaxKind.PlusPlusToken || node.operator === ts.SyntaxKind.MinusMinusToken)) {
      return this.context.assignments.updateValue(node, scope)
    }
    if (ts.isPrefixUnaryExpression(node)) {
      if (node.operator === ts.SyntaxKind.ExclamationToken) {
        return { kind: 'unary', operator: '!', operand: this.truthy(node.operand, scope) }
      }
      const operator = node.operator === ts.SyntaxKind.PlusToken ? '+' :
        node.operator === ts.SyntaxKind.MinusToken ? '-' :
        node.operator === ts.SyntaxKind.TildeToken ? '~' : undefined
      if (!operator) return unsupported(node)
      const kind = this.context.values.kind(node.operand)
      const operand = this.lower(node.operand, scope)
      if (kind === 'number') {
        if (operator === '+') return operand
        if (operator === '-') return { kind: 'unary', operator, operand }
        return this.context.runtimeCall('bitwise', [{ kind: 'string', value: operator }, operand])
      }
      if (kind === 'bigint' && operator !== '+') {
        return this.bigBinary('-', this.bigInteger(operator === '-' ? '0' : '-1'), operand)
      }
      this.context.runtime.add('arithmetic')
      return call(name('ts_runtime_numericUnary'), [{ kind: 'string', value: operator }, operand])
    }
    if (ts.isBinaryExpression(node)) {
      const token = node.operatorToken.kind
      const compound = compoundOperators.get(token) ?? (logicalAssignment.has(token) ? token : undefined)
      if (token === ts.SyntaxKind.EqualsToken || compound !== undefined) return this.context.assignments.assignValue(node, scope, compound)
      if (token === ts.SyntaxKind.CommaToken) {
        return { kind: 'sequence', first: this.lower(node.left, scope), last: this.lower(node.right, scope) }
      }
      if (token === ts.SyntaxKind.QuestionQuestionToken) {
        return this.guard(this.lower(node.left, scope), this.lower(node.right, scope), (left) => left)
      }
      if (token === ts.SyntaxKind.AmpersandAmpersandToken || token === ts.SyntaxKind.BarBarToken) {
        return this.logical(node, scope, token === ts.SyntaxKind.AmpersandAmpersandToken)
      }
      if (token === ts.SyntaxKind.InstanceOfKeyword) {
        return this.orderedOperands(node, scope, (left, right) => this.context.runtimeCall('instanceOf', [left, right]))
      }
      if (token === ts.SyntaxKind.InKeyword) {
        if (ts.isPrivateIdentifier(node.left)) {
          return this.context.classes.privateOperation('Has', node.left, this.lower(node.right, scope))
        }
        const container = this.context.values.kind(node.right)
        if (container !== 'array' && container !== 'record') {
          return this.orderedOperands(node, scope, (left, right) => this.context.members.dynamicOperation('Has', [left, right]))
        }
        return this.context.runtimeCall(container === 'array' ? 'arrayHas' : 'recordHas', [
          this.context.records.dataKey(node.left, scope), this.lower(node.right, scope),
        ])
      }
      if (token === ts.SyntaxKind.EqualsEqualsEqualsToken || token === ts.SyntaxKind.ExclamationEqualsEqualsToken ||
          token === ts.SyntaxKind.EqualsEqualsToken || token === ts.SyntaxKind.ExclamationEqualsToken) {
        return this.comparison(node, scope)
      }
      const relation = relationalOperators.get(token)
      if (relation) {
        const leftKind = this.context.values.kind(node.left)
        const rightKind = this.context.values.kind(node.right)
        return this.orderedOperands(node, scope, (left, right) => {
          if (leftKind === 'number' && rightKind === 'number') return this.binary(relation, left, right)
          if (leftKind === 'bigint' && rightKind === 'bigint') return this.bigBinary(relation, left, right)
          return this.context.runtimeCall('relational', [{ kind: 'string', value: relation }, left, right])
        })
      }
      const operator = arithmeticOperators.get(token)
      if (!operator) return unsupported(node.operatorToken)
      return this.orderedOperands(node, scope, (left, right) => this.arithmetic(node, operator, left, right))
    }
    return unsupported(node)
  }

  private bigInteger(digits: string): Expression {
    this.context.runtime.add('bigint')
    return call(name('ts_runtime_BigInt'), [{ kind: 'string', value: digits }])
  }

  private arithmetic(
    node: ts.BinaryExpression, operator: ArithmeticOperator, left: Expression, right: Expression,
  ): Expression {
    const leftKind = this.context.values.kind(node.left)
    const rightKind = this.context.values.kind(node.right)
    if (leftKind === 'number' && rightKind === 'number') return this.binary(operator, left, right)
    if (leftKind === 'bigint' && rightKind === 'bigint' && operator !== '>>>') {
      return this.bigBinary(operator, left, right)
    }
    const leftString = leftKind === 'string' && !this.mayReturnUndefinedString(node.left)
    const rightString = rightKind === 'string' && !this.mayReturnUndefinedString(node.right)
    if (operator === '+' && leftString && rightString) return this.binary('.', left, right)
    return this.context.runtimeCall('arithmetic', [{ kind: 'string', value: operator }, left, right])
  }

  private bigBinary(operator: string, left: Expression, right: Expression): Expression {
    this.context.runtime.add('bigint')
    return call(name('ts_runtime_bigints'), [{ kind: 'string', value: operator }, left, right])
  }

  private knownBoolean(node: ts.Expression): boolean {
    while (ts.isParenthesizedExpression(node)) node = node.expression
    // A global var may still hold undefined or have been replaced through globalThis.
    return !(ts.isIdentifier(node) && this.context.bindings.isScriptReference(node)) &&
      this.context.values.kind(node) === 'boolean'
  }

  truthy(node: ts.Expression, scope: Scope): Expression {
    const value = this.lower(node, scope)
    return this.knownBoolean(node) ? value : this.context.runtimeCall('truthy', [value])
  }

  private mayReturnUndefinedString(node: ts.Expression): boolean {
    return ts.isElementAccessExpression(node) || ts.isCallExpression(node)
  }

  toString(node: ts.Expression, scope: Scope): Expression {
    const value = this.lower(node, scope)
    if (value.kind === 'string') return value
    const kind = this.context.values.kind(node)
    if (['string', 'number', 'boolean', 'bigint', 'null', 'undefined'].includes(kind)) {
      return this.context.runtimeCall('toString', [value])
    }
    return this.context.runtimeCall('stringCoerce', [value])
  }

  private logical(node: ts.BinaryExpression, scope: Scope, and: boolean): Expression {
    const left = this.lower(node.left, scope)
    const right = this.lower(node.right, scope)
    if (this.knownBoolean(node.left) && this.knownBoolean(node.right)) {
      return this.binary(and ? '&&' : '||', left, right)
    }
    const cached = this.context.bindings.allocate('logical')
    const value = name(cached)
    const test = this.context.runtimeCall('truthy', [value])
    return {
      kind: 'sequence', first: { kind: 'assign-value', name: cached, value: left },
      last: { kind: 'conditional', test, yes: and ? right : value, no: and ? value : right },
    }
  }

  private comparison(node: ts.BinaryExpression, scope: Scope): Expression {
    const { left, right, operatorToken } = node
    const token = operatorToken.kind
    const not = token === ts.SyntaxKind.ExclamationEqualsEqualsToken || token === ts.SyntaxKind.ExclamationEqualsToken
    const leftKind = this.context.values.kind(left)
    const rightKind = this.context.values.kind(right)
    return this.orderedOperands(node, scope, (lhs, rhs) => {
      let equal: Expression
      if (token === ts.SyntaxKind.EqualsEqualsToken || token === ts.SyntaxKind.ExclamationEqualsToken) {
        const literal = (operand: ts.Expression) => operand.kind === ts.SyntaxKind.NullKeyword ||
          ts.isIdentifier(operand) && this.context.bindings.isUndefined(operand)
        if (literal(left) || literal(right)) {
          this.context.runtime.add('isNullish')
          equal = call(name('ts_runtime_equalsNull'), [literal(left) ? rhs : lhs])
        } else equal = this.context.runtimeCall('looseEqual', [lhs, rhs])
      } else if (leftKind === rightKind && (leftKind === 'number' || leftKind === 'boolean')) {
        return this.binary(not ? '!==' : '==', lhs, rhs)
      } else {
        equal = this.context.runtimeCall('strictEqual', [lhs, rhs])
      }
      return not ? { kind: 'unary', operator: '!', operand: equal } : equal
    })
  }

  private orderedOperands(
    node: ts.BinaryExpression, scope: Scope,
    combine: (left: Expression, right: Expression) => Expression,
  ): Expression {
    const { left, right } = node
    const leftValue = this.lower(left, scope)
    const rhs = this.lower(right, scope)
    const stableAcrossNativeOperand = !scope.suspensionSites && this.context.numericUpdates.hasStableLeftOperand(node)
    // A suspension can be represented by an empty name until continuation lowering.
    const saved = leftValue.kind === 'name' && !isSimpleOperand(rhs) &&
      !((stableAcrossNativeOperand || isPlainArithmetic(rhs)) && this.context.bindings.isInitializedLocal(left))
      ? this.context.bindings.allocate('left_operand') : undefined
    const result = combine(saved ? name(saved) : leftValue, rhs)
    return saved ? {
      kind: 'sequence', first: { kind: 'assign-value', name: saved, value: leftValue }, last: result,
    } : result
  }

  isNullish(value: Expression): Expression {
    this.context.runtime.add('null')
    this.context.runtime.add('undefined')
    return this.context.runtimeCall('isNullish', [value])
  }

  guard(
    receiver: Expression, fallback: Expression, next: (value: Expression) => Expression,
  ): Expression {
    const cached = this.context.bindings.allocate('receiver')
    return {
      kind: 'sequence', first: { kind: 'assign-value', name: cached, value: receiver },
      last: { kind: 'conditional', test: this.isNullish(name(cached)), yes: fallback, no: next(name(cached)) },
    }
  }

  binary(operator: Operator, left: Expression, right: Expression): Expression {
    switch (operator) {
      case '.': {
        if (left.kind !== 'name' || right.kind === 'string' || right.kind === 'name') {
          return { kind: 'binary', operator, left, right }
        }
        // AHK may defer reading a variable operand until the other operand has run.
        const snapshot = this.context.bindings.allocate('concatenation')
        return {
          kind: 'sequence', first: { kind: 'assign-value', name: snapshot, value: left },
          last: { kind: 'binary', operator, left: name(snapshot), right },
        }
      }
      case '/': case '%': case '**': {
        if (operator === '/' && right.kind === 'number' && right.value !== 0) {
          return { kind: 'binary', operator, left, right }
        }
        this.context.runtime.add('numberSpecial')
        const operation = { '/': 'Divide', '%': 'Remainder', '**': 'Power' }[operator]
        return call(name('ts_runtime_number' + operation), [left, right])
      }
      case '&': case '|': case '^': case '~': case '<<': case '>>': case '>>>':
        return this.context.runtimeCall('bitwise', [{ kind: 'string', value: operator }, left, right])
      default: return { kind: 'binary', operator, left, right }
    }
  }

  staticRegExp(node: ts.CallExpression | ts.NewExpression, callee: ts.Expression): Expression | undefined {
    if (!ts.isIdentifier(callee) || !this.context.bindings.isStandard(callee, 'RegExp')) return
    const [pattern, flags, ...rest] = node.arguments ?? []
    if (!pattern || !ts.isStringLiteralLike(pattern) || flags && !ts.isStringLiteralLike(flags) || rest.length) return
    const text = flags?.text ?? ''
    let source: string
    try { source = new RegExp(pattern.text, text).source }
    catch (error) {
      if (!(error instanceof SyntaxError)) throw error
      this.context.runtime.add('regexpIntrinsic')
      return call(name('ts_runtime_regexpSyntax'), [{ kind: 'string', value: error.message }])
    }
    try {
      const compiled = prepareRegExpPattern(pattern.text, text)
      if (!compiled.chunks && (source !== compiled.source || !compiled.source)) {
        return this.regexpLiteral({ ...compiled, source, chunks: [compiled.source] })
      }
      return this.regexpLiteral({ ...compiled, source })
    } catch {
      return undefined
    }
  }

  staticFunction(node: ts.CallExpression | ts.NewExpression, scope: Scope): Expression | undefined {
    const site = this.context.literalFunctions.get(node)
    if (!site) return
    this.context.runtime.add('functionPrototype')
    if ('viaCall' in site) {
      if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) return
      const ctor = this.context.bindings.allocate('function_constructor')
      const method = this.context.bindings.allocate('function_call')
      const args = this.context.calls.arguments(node, scope)
      const test = call(name('ts_runtime_isFunctionCall'), [name(ctor), name(method)])
      const invoke: Expression = {
        kind: 'conditional', test,
        yes: { kind: 'sequence', first: args[0]!, last: this.lowerFunctionSource(site.viaCall, scope) },
        no: this.context.members.dynamicOperation('Invoke', [name(method), name(ctor), ...args]),
      }
      return {
        kind: 'sequence', first: { kind: 'assign-value', name: ctor, value: this.lower(node.expression.expression, scope) },
        last: { kind: 'sequence', first: { kind: 'assign-value', name: method,
          value: this.context.members.dynamicOperation('Read', [name(ctor), { kind: 'string', value: 'call' }]) }, last: invoke },
      }
    }
    if ('special' in site) {
      this.context.runtime.add('specialFunction')
      const target = this.context.bindings.allocate('special_constructor')
      const current = name(target)
      const args = this.context.calls.arguments(node, scope)
      const fallback = ts.isNewExpression(node) ? this.context.runtimeCall('construct', [current, ...args])
        : this.context.members.dynamicOperation('Invoke', [current, this.context.runtimeCall('undefined', []), ...args])
      const compiled = site.compiled
      const result = 'syntaxError' in compiled || site.special === 'Function' ? this.lowerFunctionSource(compiled, scope)
        : call(name('ts_runtime_specialSource'), [
          this.context.functions.callback(compiled.expression, scope, { kind: 'string', value: 'anonymous' }),
          { kind: 'array', elements: (compiled.source.match(/[\s\S]{1,2048}/gu) ?? []).map(value => ({ kind: 'string', value })) },
        ])
      return {
        kind: 'sequence', first: { kind: 'assign-value', name: target, value: this.lower(node.expression, scope) },
        last: { kind: 'conditional', test: call(name(site.derived ? 'ts_runtime_isFunctionSubclass' : 'ts_runtime_isSpecialConstructor'), [
          current, { kind: 'string', value: site.special },
        ]), yes: site.derived ? call(name('ts_runtime_functionSubclassInstance'), [current, result]) : result, no: fallback },
      }
    }
    if ('alternatives' in site) {
      const argumentBinding = this.context.bindings.allocate('function_source_arguments')
      const args = name(argumentBinding)
      const last = site.alternatives.reduceRight<Expression>((fallback, candidate) => ({
        kind: 'conditional', test: call(name('ts_runtime_matchFunctionArguments'), [args, {
          kind: 'array', elements: candidate.arguments.map(value => ({ kind: 'string', value })),
        }]),
        yes: this.lowerFunctionSource(candidate.function, scope), no: fallback,
      }), call(name('ts_runtime_emptyFunctionFromStrings'), [args]))
      return {
        kind: 'sequence', first: { kind: 'assign-value', name: argumentBinding,
          value: call(name('ts_runtime_functionArgumentStrings'), this.context.calls.arguments(node, scope)) }, last,
      }
    }
    if (('evaluation' in site && !site.direct || 'syntaxError' in site && site.indirect) &&
        ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const target = this.context.bindings.allocate('indirect_eval')
      const evaluation = 'evaluation' in site ? call({ kind: 'group', value: this.context.functions.callback(
        site.evaluation, { ...scope, receiver: this.context.runtimeCall('globalObject', []) }) }, [])
        : this.lowerFunctionSource(site, scope)
      return { kind: 'sequence', first: { kind: 'assign-value', name: target, value: this.lower(node.expression, scope) },
        last: { kind: 'conditional', test: this.binary('==', name(target), call(name('ts_runtime_evalIntrinsic'), [])),
          yes: evaluation, no: this.context.members.dynamicOperation('Invoke', [
            name(target), this.context.runtimeCall('undefined', []), ...this.context.calls.arguments(node, scope),
          ]) } }
    }
    if ('evaluation' in site) {
      const environment = site.direct ? scope : { ...scope, receiver: this.context.runtimeCall('globalObject', []) }
      const evaluation = call({ kind: 'group', value: this.context.functions.callback(site.evaluation, environment) }, [])
      if (site.comment) {
        const [offset, tail, line] = site.comment
        const test = call(name('ts_runtime_commentBreak'), [
          this.lower(node.arguments![0]!, scope), { kind: 'number', value: offset },
          { kind: 'number', value: tail }, { kind: 'boolean', value: line },
        ])
        return { kind: 'conditional', test, yes: evaluation, no: this.context.runtimeCall('undefined', []) }
      }
      return site.direct ? evaluation : { kind: 'sequence', first: this.lower(node.expression, scope), last: evaluation }
    }
    const value = this.lowerFunctionSource(site, scope)
    return 'syntaxError' in site && site.indirect ? { kind: 'sequence', first: this.lower(node.expression, scope), last: value } : value
  }

  private lowerFunctionSource(site: FunctionSource, scope: Scope): Expression {
    if ('syntaxError' in site) return call(name('ts_runtime_functionSyntax'), [{ kind: 'string', value: site.syntaxError }])
    const receiver = this.context.functions.callback(site.expression, scope)
    const source: Expression = {
      kind: 'array', elements: (site.source.match(/[\s\S]{1,2048}/gu) ?? []).map(value => ({ kind: 'string', value })),
    }
    return this.context.runtimeCall('literalFunction', [
      receiver, { kind: 'number', value: functionLength(site.expression) },
      source, { kind: 'boolean', value: site.strict },
    ])
  }

  private regexpLiteral({ source, flags, chunks, surrogate, set, names, matcher }: {
    source: string; flags: string; chunks?: readonly string[] | null | undefined; surrogate?: number; set?: CharacterSetPattern
    matcher?: MatcherData
    names?: readonly string[] | undefined
  }): Expression {
    this.context.runtime.add('regexp')
    const args: Expression[] = [{ kind: 'string', value: source }, { kind: 'string', value: flags }]
    if (matcher) {
      const encode = (data: MatcherData): Expression => typeof data === 'string' ? { kind: 'string', value: data }
        : typeof data === 'number' ? { kind: 'number', value: data } : { kind: 'array', elements: data.map(encode) }
      args.push({ kind: 'array', elements: [] }, { kind: 'number', value: 0 },
        { kind: 'boolean', value: false }, { kind: 'boolean', value: false }, encode(matcher))
      return call(name('ts_runtime_RegExp'), args)
    }
    if (chunks || surrogate !== undefined || set || names?.length) {
      args.push({ kind: 'array', elements: (chunks ?? []).map((value) => ({ kind: 'string', value })) })
    }
    if (surrogate !== undefined || set || names?.length) args.push({ kind: 'number', value: surrogate ?? 0 })
    if (set) {
      args.push({
        kind: 'array', elements: [
          { kind: 'array', elements: set.ranges.map(value => ({ kind: 'string', value })) },
          { kind: 'number', value: set.minimum }, { kind: 'number', value: set.maximum },
          { kind: 'boolean', value: set.greedy }, { kind: 'boolean', value: set.start }, { kind: 'boolean', value: set.end },
          { kind: 'boolean', value: set.emptyStart }, { kind: 'string', value: set.scanUnits },
          ...set.sequences ? [{ kind: 'array' as const, elements: set.sequences.map(value => ({ kind: 'string' as const, value })) }] : [],
        ],
      })
    }
    if (names?.length) {
      if (!set) args.push({ kind: 'boolean', value: false })
      args.push({ kind: 'array', elements: names.map(value => ({ kind: 'string', value })) })
    }
    return call(name('ts_runtime_RegExp'), args)
  }

  reference(node: ts.Identifier, preserveSource = true): Expression {
    if (this.context.bindings.isLoopHeadTDZ(node)) return this.unboundName(node)
    if (this.context.bindings.isScriptReference(node)) return this.scriptAccess(node, 'Read')
    if (this.context.bindings.isGlobalThis(node)) return this.context.runtimeCall('globalObject', [])
    if (this.context.bindings.isStandard(node, 'Function')) {
      this.context.runtime.add('functionPrototype')
      return call(name('ts_runtime_functionIntrinsic'), [])
    }
    if (this.context.bindings.isStandard(node, 'eval')) {
      this.context.runtime.add('functionPrototype')
      return call(name('ts_runtime_evalIntrinsic'), [])
    }
    if (this.context.bindings.isRuntimeUnbound(node)) return this.unboundName(node)
    if (binaryStorageConstructors.has(node.text) && this.context.bindings.isStandard(node, node.text)) {
      return this.context.runtimeCall('binaryIntrinsic', [{ kind: 'string', value: node.text }])
    }
    if (keyedConstructors.has(node.text) && this.context.bindings.isStandard(node, node.text)) {
      return this.context.runtimeCall('keyedIntrinsic', [{ kind: 'string', value: node.text }])
    }
    if (this.context.bindings.isStandard(node, 'Date')) return this.context.runtimeCall('dateIntrinsic', [])
    if (this.context.bindings.isStandard(node, 'RegExp')) return this.context.runtimeCall('regexpIntrinsic', [])
    if (this.context.bindings.isStandard(node, 'Promise')) return this.context.runtimeCall('promiseIntrinsic', [])
    if (this.context.bindings.isStandard(node, 'Symbol')) return this.context.runtimeCall('symbolIntrinsic', [])
    if (uriGlobals.has(node.text) && this.context.bindings.isStandard(node, node.text)) {
      this.context.runtime.add('uri')
      return call(name('ts_runtime_uriIntrinsic'), [{ kind: 'string', value: node.text }])
    }
    if (['Number', 'Boolean', 'parseInt', 'parseFloat', 'isNaN', 'isFinite'].includes(node.text) &&
        this.context.bindings.isStandard(node, node.text)) {
      this.context.runtime.add('scalarIntrinsic')
      const helper = node.text === 'Number' || node.text === 'Boolean'
        ? 'ts_runtime_scalarIntrinsic' : 'ts_runtime_globalNumberIntrinsic'
      return call(name(helper), [{ kind: 'string', value: node.text }])
    }
    if (this.context.bindings.isStandard(node, 'Reflect')) {
      this.context.runtime.add('reflect')
      return call(name('ts_runtime_reflectIntrinsic'), [])
    }
    if (this.context.bindings.isUndefined(node)) return this.context.runtimeCall('undefined', [])
    if (this.context.bindings.isStandard(node, 'NaN')) return this.numberConstant('nan')
    if (this.context.bindings.isStandard(node, 'Infinity')) return this.numberConstant('positiveInfinity')
    if (this.context.bindings.isStandard(node, 'Math')) return this.context.runtimeCall('mathObject', [])
    if (this.context.bindings.isStandard(node, 'Intl')) return this.context.runtimeCall('intlObject', [])
    if (this.context.bindings.isStandard(node, 'Proxy')) return this.context.runtimeCall('proxyIntrinsic', [])
    if (['WeakRef', 'FinalizationRegistry'].includes(node.text) && this.context.bindings.isStandard(node, node.text)) {
      this.context.runtime.add('weakReferences')
      return call(name('ts_runtime_weakReferenceIntrinsic'), [{ kind: 'string', value: node.text }])
    }
    if (this.context.bindings.isStandard(node, 'JSON')) return this.context.runtimeCall('jsonIntrinsic', [])
    if (this.context.bindings.isStandard(node, 'Atomics')) return this.context.runtimeCall('atomicsIntrinsic', [])
    if (this.context.bindings.isStandard(node, 'BigInt')) return this.context.runtimeCall('bigintIntrinsic', [])
    if (this.context.bindings.isStandard(node, 'String')) return this.context.runtimeCall('stringIntrinsic', [])
    if (this.context.bindings.isStandard(node, 'Array')) return this.context.runtimeCall('arrayIntrinsic', [])
    if (this.context.bindings.isStandard(node, 'Object')) return this.context.runtimeCall('objectIntrinsic', [])
    if (Object.hasOwn(typedArrays, node.text) && this.context.bindings.isStandard(node, node.text)) {
      return this.context.runtimeCall('typedArrayIntrinsic', [{ kind: 'string', value: node.text }])
    }
    if (this.context.calls.errorClass(node)) {
      return this.context.runtimeCall('errorIntrinsic', [{ kind: 'string', value: node.text }])
    }
    const native = this.context.bindings.native(node)
    if (native?.kind === 'value') {
      const value = name(native.name)
      return this.context.values.kind(node) === 'number' ? call(name('Float'), [value]) : value
    }
    if (native || this.context.bindings.libraryFunction(node)) return fail(node, 'Use native functions in direct calls.')
    const symbol = this.context.bindings.symbol(node)
    const member = symbol.valueDeclaration
    if (member && ts.isSourceFile(member) && this.context.project.files.has(member)) return this.context.namespaces.value(symbol)
    if (member && ts.isEnumMember(member)) {
      const constant = this.context.bindings.enumConstant(member)
      if (constant !== undefined) return this.literalValue(constant, member)
      return this.context.runtimeCall('optionalField', [
        name(this.context.bindings.identifier(member.parent.name)), this.context.records.recordKey(member.name),
      ])
    }
    return this.context.functions.callableReference(symbol, this.context.bindings.identifier(node), preserveSource)
  }

  unboundName(node: ts.Identifier, values: readonly Expression[] = []): Expression {
    return this.context.runtimeCall('unboundName', [{ kind: 'string', value: node.text }, ...values])
  }

  scriptAccess(node: ts.Identifier, operation: 'Read' | 'Write' | 'TypeOf' | 'Delete', args: readonly Expression[] = []): Expression {
    this.context.runtime.add('scriptGlobal')
    const key: Expression = { kind: 'string', value: node.text }
    if (operation === 'Write') {
      if (this.context.bindings.isRuntimeUnbound(node) && this.context.bindings.isStrictScriptReference(node)) {
        return call(name('ts_runtime_scriptWriteResolved'), [key, call(name('ts_runtime_scriptHas'), [key]), ...args])
      }
      return call(name('ts_runtime_scriptWrite'), [key, {
        kind: 'boolean', value: this.context.bindings.isStrictScriptReference(node),
      }, ...args])
    }
    return call(name('ts_runtime_script' + operation), [key])
  }

  numberConstant(kind: 'nan' | 'positiveInfinity' | 'negativeInfinity' | 'negativeZero'): Expression {
    this.context.runtime.add('numberSpecial')
    return call(name('ts_runtime_numberConstant'), [{ kind: 'string', value: kind }])
  }

  private stringValue(node: ts.Node & { text: string }): Expression {
    return { kind: 'string', value: node.text }
  }

  private template(node: ts.TemplateExpression, scope: Scope): Expression {
    let value = this.stringValue(node.head)
    for (const span of node.templateSpans) {
      value = { kind: 'binary', operator: '.', left: value, right: this.toString(span.expression, scope) }
      if (span.literal.text) {
        value = { kind: 'binary', operator: '.', left: value, right: this.stringValue(span.literal) }
      }
    }
    return value
  }

  private taggedTemplate(node: ts.TaggedTemplateExpression, scope: Scope): Expression {
    const { template } = node
    const tag = this.context.calls.callTargetSyntax(node.tag)
    const spans = ts.isTemplateExpression(template) ? template.templateSpans : []
    const literals = [ts.isTemplateExpression(template) ? template.head : template, ...spans.map((span) => span.literal)]
    // The TypeScript scanner records invalid tagged escapes without a parse error.
    const { ContainsInvalidEscape } = ts.TokenFlags as typeof ts.TokenFlags & { ContainsInvalidEscape: number }
    const cooked: Expression = { kind: 'array', elements: literals.map(literal =>
      ((literal as { templateFlags?: number }).templateFlags ?? 0) & ContainsInvalidEscape
        ? this.context.runtimeCall('undefined', []) : this.stringValue(literal)) }
    const raw: Expression = { kind: 'array', elements: literals.map((literal) => ({
      kind: 'string', value: (literal.rawText ?? literal.text).replace(/\r\n?/g, '\n'),
    })) }
    const cache = evalTemplateCache(node.getSourceFile())
    const site = this.context.runtimeCall('template', [{ kind: 'string', value: this.context.bindings.allocate('template') }, cooked, raw, ...(cache ? [name(this.context.bindings.identifier(cache))] : [])])
    const args = [site, ...spans.map((span) => this.lower(span.expression, scope))]
    if (ts.isPropertyAccessExpression(tag) && ts.isIdentifier(tag.expression) &&
        this.context.bindings.isStandard(tag.expression, 'String') && tag.name.text === 'raw') {
      this.context.runtime.add('stringIntrinsic')
      const method = call(name('ts_runtime_stringStaticMethod'), [{ kind: 'string', value: 'raw' }])
      return call({ kind: 'group', value: method }, args)
    }
    if (ts.isPropertyAccessExpression(tag) || ts.isElementAccessExpression(tag)) {
      const kind = this.context.values.kind(tag.expression)
      if (usesDynamicDispatch(kind) || kind === 'record' || kind === 'instance' || kind === 'constructor') {
        return this.context.members.callDynamicMember(tag, args, this.lower(tag.expression, scope), scope)
      }
    }
    if (ts.isCallExpression(tag)) return this.context.members.dynamicOperation('Invoke', [
      this.lower(tag, scope), this.context.runtimeCall('undefined', []), ...args,
    ])
    return call(this.lower(tag, scope), args)
  }
}
