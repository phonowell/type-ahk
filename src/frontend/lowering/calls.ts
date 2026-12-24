import { inlineArrayCall } from './array-inline.js'
import { bufferMethods, dataViewTypes } from '../../binary-storage.js'
import ts from 'typescript'
import { arrayMethods, arrayMutationMethods } from '../../array-methods.js'
import { call, member as memberExpression, name } from '../../ahk.js'
import type { Expression } from '../../ahk.js'
import { typedArrayOperations, typedArrayDirectMethods } from '../../typed-arrays.js'
import type { NativeCall } from '../bindings.js'
import { directEvalOrigin } from '../literal-functions.js'
import { unsupported } from '../diagnostic.js'
import type { Scope, LoweringContext } from './context.js'
import { errorConstructors } from './builtins.js'
import { usesDynamicDispatch, usesDynamicProperties } from '../values.js'

// Native numeric conversion of a plain operand cannot write a JS
// binding. The operand itself can still contain a call or assignment.
function inertOperand(value: Expression): boolean {
  switch (value.kind) {
    case 'name': case 'number': case 'boolean': case 'string': return true
    case 'group': return inertOperand(value.value)
    case 'unary': return inertOperand(value.operand)
    case 'binary': return inertOperand(value.left) && inertOperand(value.right)
    case 'array': return value.elements.every(inertOperand)
    case 'call': return value.callee.kind === 'name' && ['Integer', 'Float'].includes(value.callee.text) &&
      value.args.length === 1 && inertOperand(value.args[0]!)
    default: return false
  }
}

const stringMethods = new Set([
  'toString', 'valueOf', 'trim', 'at', 'charAt', 'charCodeAt', 'codePointAt',
  'slice', 'substring', 'indexOf', 'lastIndexOf', 'concat', 'includes', 'startsWith', 'endsWith', 'hasOwnProperty',
  'repeat', 'padStart', 'padEnd',
])

export class CallLowering {
  constructor(private readonly context: Pick<LoweringContext,
    'bindings' | 'classes' | 'expressions' | 'functions' | 'members' | 'namespaces' | 'records' |
    'project' | 'runtime' | 'runtimeCall' | 'values' | 'webViewPage'
  >) {}

  callTargetSyntax(node: ts.Expression): ts.Expression {
    let target = node
    while (ts.isParenthesizedExpression(target) || ts.isNonNullExpression(target)) target = target.expression
    return ts.isOptionalChain(target) ? node : target
  }

  lower(node: ts.CallExpression, scope: Scope): Expression {
    const calleeNode = this.callTargetSyntax(node.expression)
    if (ts.isParenthesizedExpression(node.expression)) {
      let target: ts.Expression = node.expression
      while (ts.isParenthesizedExpression(target)) target = target.expression
      if (ts.isOptionalChain(target) && (ts.isPropertyAccessExpression(target) || ts.isElementAccessExpression(target)) &&
          !(ts.isPropertyAccessExpression(target) && ts.isPrivateIdentifier(target.name))) {
        const saved = this.context.bindings.allocate('chain_receiver')
        const callback = this.context.members.chain(target.expression, scope, receiver => {
          const bind = (base: Expression): Expression => ({
            kind: 'sequence', first: { kind: 'assign-value', name: saved, value: base },
            last: this.context.members.dynamicOperation('Read', [name(saved), this.context.members.dynamicKey(target, scope)]),
          })
          return target.questionDotToken ? this.context.expressions.guard(receiver, this.context.runtimeCall('undefined', []), bind)
            : bind(receiver)
        })
        const slot = this.context.bindings.allocate('chain_method')
        return { kind: 'sequence', first: { kind: 'assign-value', name: saved, value: this.context.runtimeCall('undefined', []) },
          last: { kind: 'sequence', first: { kind: 'assign-value', name: slot, value: callback },
            last: this.context.members.dynamicOperation('Invoke', [name(slot), name(saved), ...this.arguments(node, scope)]) } }
      }
    }
    const generated = this.context.expressions.staticFunction(node, scope)
    if (generated) return generated
    const regexp = this.context.expressions.staticRegExp(node, calleeNode)
    if (regexp) return regexp
    if (ts.isIdentifier(calleeNode)) {
      if (this.context.bindings.isScriptReference(calleeNode)) {
        const callback = this.context.bindings.allocate('callback')
        return {
          kind: 'sequence', first: { kind: 'assign-value', name: callback, value: this.context.expressions.scriptAccess(calleeNode, 'Read') },
          last: this.context.members.dynamicOperation('Invoke', [
            name(callback), this.context.runtimeCall('undefined', []), ...this.arguments(node, scope),
          ]),
        }
      }
      if (this.context.bindings.isRuntimeUnbound(calleeNode)) return this.context.expressions.unboundName(calleeNode)
    }
    if (calleeNode.kind === ts.SyntaxKind.SuperKeyword && scope.runSuper) {
      return scope.runSuper(this.arguments(node, scope))
    }
    if (ts.isPropertyAccessExpression(calleeNode)) {
      const native = this.context.bindings.nativeMember(calleeNode)
      if (native?.kind === 'function' && !this.context.bindings.namespaceMember(calleeNode)) {
        const receiver = this.context.expressions.lower(calleeNode.expression, scope)
        const result = call(memberExpression(receiver, native.name), this.arguments(node, scope, native))
        return this.context.values.kind(node) === 'number' ? call(name('Float'), [result]) : result
      }
    }
    if (calleeNode.kind === ts.SyntaxKind.ImportKeyword) {
      const { aliases, dynamicImports, indices, projectWideImports } = this.context.project
      const [specifier, options] = node.arguments
      const origin = directEvalOrigin(node.getSourceFile())
      const targets = dynamicImports.get(node) ?? (origin && specifier && ts.isStringLiteralLike(specifier)
        ? dynamicImports.get(origin)?.filter(target => target.specifier === specifier.text) : undefined)
      if (!targets || !specifier) return unsupported(node)
      if (projectWideImports.has(node)) {
        const lookup = this.context.namespaces.projectLookup(node.getSourceFile(), targets, aliases, indices)
        return this.importWithOptions('importProject', specifier, options, [name(lookup)], scope)
      }
      const namespaces = targets.map((target) => {
        const symbol = this.context.bindings.moduleSymbol(target.file)
        const entry: Expression[] = [{ kind: 'number', value: target.index }, name(this.context.namespaces.accessor(symbol, target.file))]
        return entry
      })
      const hasJson = targets.some(({ file }) => file.fileName.endsWith('.json'))
      if (!options && !hasJson && ts.isStringLiteralLike(specifier) && namespaces.length) {
        return call(name('ts_runtime_importModule'), namespaces[0]!)
      }
      const entries = targets.map((target, index): Expression => ({
        kind: 'array', elements: [
          { kind: 'string', value: target.specifier }, ...namespaces[index]!,
          { kind: 'boolean', value: target.file.fileName.endsWith('.json') },
        ],
      }))
      if (!options && !hasJson) return call(name('ts_runtime_importSpecifier'), [
        this.context.expressions.lower(specifier, scope), ...entries,
      ])
      return this.importWithOptions('importAttributes', specifier, options, entries, scope)
    }
    if (node.questionDotToken) return unsupported(node)
    const errorClass = this.errorClass(calleeNode)
    if (errorClass) return this.errorOperation('createError', [errorClass, ...this.arguments(node, scope)])
    if (scope.objectHome && (ts.isPropertyAccessExpression(calleeNode) || ts.isElementAccessExpression(calleeNode)) &&
        calleeNode.expression.kind === ts.SyntaxKind.SuperKeyword) {
      return this.context.members.dynamicOperation('Invoke', [
        this.context.expressions.lower(calleeNode, scope), scope.receiver!, ...this.arguments(node, scope),
      ])
    }
    if (scope.superHome && (ts.isPropertyAccessExpression(calleeNode) || ts.isElementAccessExpression(calleeNode)) &&
        calleeNode.expression.kind === ts.SyntaxKind.SuperKeyword) {
      return call({ kind: 'group', value: this.context.expressions.lower(calleeNode, scope) }, this.arguments(node, scope))
    }
    let identifier: ts.Identifier | undefined
    if (ts.isPropertyAccessExpression(calleeNode)) {
      const member = calleeNode
      if (ts.isIdentifier(member.expression) && this.context.bindings.isStandard(member.expression, 'String') &&
          ['fromCharCode', 'fromCodePoint', 'raw'].includes(member.name.text)) {
        this.context.runtime.add('stringIntrinsic')
        const method = call(name('ts_runtime_stringStaticMethod'), [{ kind: 'string', value: member.name.text }])
        return call({ kind: 'group', value: method }, this.arguments(node, scope))
      }
      if (ts.isIdentifier(member.expression) && this.context.bindings.isStandard(member.expression, 'Math')) {
        this.context.runtime.add('mathObject')
        const method = call(name('ts_runtime_mathMethod'), [{ kind: 'string', value: member.name.text }])
        return call({ kind: 'group', value: method }, this.arguments(node, scope))
      }
      if (ts.isIdentifier(member.expression) && this.context.bindings.isStandard(member.expression, 'Reflect')) {
        return this.context.members.callDynamicMember(member, this.arguments(node, scope), this.context.expressions.lower(member.expression, scope), scope)
      }
      if (ts.isIdentifier(member.expression) && this.context.bindings.isStandard(member.expression, member.expression.text)) {
        const owner = member.expression.text
        const args = () => this.arguments(node, scope)
        if (owner === 'ArrayBuffer' && member.name.text === 'isView') {
          this.context.runtime.add('byteArray')
          this.context.runtime.add('dataView')
          return call(name('ts_runtime_isView'), args())
        }
      }
      identifier = this.context.bindings.namespaceMember(calleeNode)
      if (!identifier) {
        const member = calleeNode
        const receiver = ts.isPrivateIdentifier(member.name) ? 'instance' : this.context.values.kind(member.expression)
        if (receiver === 'data-view' && dataViewTypes.has(member.name.text.slice(3))) {
          return this.dataViewCall(node, member.name.text, member.expression, scope)
        }
        if (receiver === 'byte-array') {
          return this.byteArrayCall(node, member.name.text, this.context.expressions.lower(member.expression, scope), scope)
        }
        if (receiver === 'shared-buffer') {
          const implementation = bufferMethods.get(member.name.text)
          if (implementation) return call(name(implementation), [
            this.context.expressions.lower(member.expression, scope), ...this.arguments(node, scope),
          ])
        }
        if (usesDynamicDispatch(receiver) || receiver === 'symbol') {
          return this.context.members.callDynamicMember(member, this.arguments(node, scope), this.context.expressions.lower(member.expression, scope), scope)
        }
        if (receiver === 'iterator' || receiver === 'async-iterator') {
          const method = { next: 'Next', return: 'Close', throw: 'Raise' }[member.name.text]
          if (!method) return unsupported(member.name)
          return call(memberExpression(this.context.expressions.lower(member.expression, scope), method), this.arguments(node, scope))
        }
        if (receiver === 'instance' || receiver === 'constructor') {
          if (this.context.members.isObjectPrototypeAccess(member)) {
            return this.context.members.callDynamicMember(member, this.arguments(node, scope), this.context.expressions.lower(member.expression, scope), scope)
          }
          const receiver = this.context.expressions.lower(member.expression, scope)
          const access = this.context.classes.classAccess(member, receiver)
          if (ts.isPrivateIdentifier(member.name) || receiver.kind === 'name' && receiver.text === 'super') {
            return call(this.context.bindings.isMethod(member.name) ? access : { kind: 'group', value: access }, this.arguments(node, scope))
          }
          this.context.runtime.add('runtimeClass')
          const callee = call(name('ts_runtime_classCallTarget'), [receiver, { kind: 'string', value: access.property }])
          return call(name('ts_runtime_classInvoke'), [callee, ...this.arguments(node, scope)])
        }
        if (usesDynamicProperties(receiver) || this.context.values.builtInPrototype(member.expression)) {
          return this.context.members.callDynamicMember(member, this.arguments(node, scope), this.context.expressions.lower(member.expression, scope), scope)
        }
        if (receiver === 'record') return this.callRecordMember(node, member, scope)
        if (receiver === 'string' || receiver === 'boxed-string') {
          return this.stringCall(node, member, scope, this.context.expressions.lower(member.expression, scope))
        }
        if (receiver === 'number' || receiver === 'boolean' || receiver === 'bigint') {
          return this.primitiveCall(node, member, scope, receiver)
        }
        if (receiver === 'array') return this.arrayCall(node, member, scope)
        return this.context.members.callDynamicMember(member, this.arguments(node, scope), this.context.expressions.lower(member.expression, scope), scope)
      }
      if (calleeNode.questionDotToken) return unsupported(calleeNode)
    } else if (ts.isElementAccessExpression(calleeNode)) {
      const member = calleeNode
      const kind = this.context.values.kind(member.expression)
      if (ts.isStringLiteralLike(member.argumentExpression)) {
        if (kind === 'data-view' && dataViewTypes.has(member.argumentExpression.text.slice(3))) {
          return this.dataViewCall(node, member.argumentExpression.text, member.expression, scope)
        }
        if (kind === 'shared-buffer' && ['slice', 'resize', 'grow', 'transfer', 'transferToFixedLength'].includes(member.argumentExpression.text)) {
          return call(memberExpression(this.context.expressions.lower(member.expression, scope), member.argumentExpression.text), this.arguments(node, scope))
        }
      }
      if (kind === 'array' && this.context.classes.wellKnownSymbol(member.argumentExpression) !== 'iterator' ||
          kind === 'symbol' || usesDynamicProperties(kind) || this.context.values.builtInPrototype(member.expression)) {
        return this.context.members.callDynamicMember(member, this.arguments(node, scope), this.context.expressions.lower(member.expression, scope), scope)
      }
      if (kind === 'string' || kind === 'boxed-string') {
        if (this.context.classes.wellKnownSymbol(member.argumentExpression) === 'iterator') {
          return this.context.runtimeCall('stringIterator', [
            this.context.expressions.lower(member.expression, scope), ...this.arguments(node, scope),
          ])
        }
        return this.stringCall(node, member, scope, this.context.expressions.lower(member.expression, scope))
      }
      if (kind === 'number' || kind === 'boolean' || kind === 'bigint') {
        return this.primitiveCall(node, member, scope, kind)
      }
      if (kind === 'array' && this.context.classes.wellKnownSymbol(member.argumentExpression) === 'iterator') {
        this.context.runtime.add('iterator')
        return call(name('ts_runtime_ArrayIterator'), [this.context.expressions.lower(member.expression, scope)])
      }
      if (kind === 'record') return this.callRecordMember(node, member, scope)
      if (kind === 'instance' || kind === 'constructor') {
        const receiver = this.context.expressions.lower(member.expression, scope)
        if (receiver.kind === 'name' && receiver.text === 'super') {
          const access = this.context.classes.classAccess(member, receiver)
          const target = this.context.bindings.isMethod(member.argumentExpression) ? access : { kind: 'group' as const, value: access }
          return call(target, this.arguments(node, scope))
        }
        const computed = this.context.classes.classBracketKey(member, scope)
        const key: Expression = computed ??
          { kind: 'string', value: this.context.classes.classAccess(member, receiver).property }
        this.context.runtime.add('runtimeClass')
        const callee = call(name('ts_runtime_classCallTarget'), [receiver, key])
        return call(name('ts_runtime_classInvoke'), [callee, ...this.arguments(node, scope)])
      }
      return this.context.members.callDynamicMember(member, this.arguments(node, scope), this.context.expressions.lower(member.expression, scope), scope)
    } else if (ts.isIdentifier(calleeNode)) {
      identifier = calleeNode
    }
    if (identifier && ['parseInt', 'parseFloat', 'isNaN', 'isFinite'].includes(identifier.text) &&
        this.context.bindings.isStandard(identifier, identifier.text)) {
      return this.context.runtimeCall('globalNumber', [{ kind: 'string', value: identifier.text }, ...this.arguments(node, scope)])
    }
    if (identifier && this.context.bindings.isStandard(identifier, 'Number')) {
      this.context.runtime.add('arithmetic')
      return call(name('ts_runtime_numberConvert'), this.arguments(node, scope))
    }
    if (identifier && this.context.bindings.isStandard(identifier, 'Boolean')) {
      this.context.runtime.add('scalarIntrinsic')
      return call(name('ts_runtime_scalarBoolean'), this.arguments(node, scope))
    }
    if (identifier && this.context.bindings.isStandard(identifier, 'BigInt')) {
      this.context.runtime.add('bigintConversion')
      return call(name('ts_runtime_bigIntConvert'), this.arguments(node, scope))
    }
    if (identifier && this.context.bindings.isStandard(identifier, 'String')) {
      this.context.runtime.add('stringCoerce')
      return call(name('ts_runtime_stringConvert'), this.arguments(node, scope))
    }
    if (identifier && this.context.bindings.isStandard(identifier, 'Object')) {
      return this.context.runtimeCall('objectConvert', this.arguments(node, scope))
    }
    if (identifier && this.context.bindings.isStandard(identifier, 'Array')) {
      this.context.runtime.add('arrayFactory')
      return call(name('ts_runtime_arrayCreate'), this.arguments(node, scope))
    }
    if (identifier && this.context.bindings.isStandard(identifier, 'Symbol')) {
      return this.context.runtimeCall('symbol', this.arguments(node, scope))
    }
    const builtin = identifier && this.context.bindings.native(identifier)
    const native = builtin?.kind === 'function' ? builtin : undefined
    const target = native?.name ?? (identifier && this.context.bindings.libraryFunction(identifier))
    const callee = target ? name(target) : identifier ? this.context.expressions.reference(identifier, false) : this.context.expressions.lower(calleeNode, scope)
    if (!native && this.context.values.kind(calleeNode) !== 'callable') {
      const callback = this.context.bindings.allocate('callback')
      return {
        kind: 'sequence', first: { kind: 'assign-value', name: callback, value: callee },
        last: this.context.members.dynamicOperation('Invoke', [name(callback), this.context.runtimeCall('undefined', []), ...this.arguments(node, scope)]),
      }
    }
    if (native?.runtime) this.context.runtime.add(native.runtime)
    const args = this.arguments(node, scope, native)
    if (native?.runtime === 'webView') args[0] = this.context.webViewPage(node)
    const result = call(callee, args)
    if (target && !native?.runtime && result.kind === 'call' && this.context.values.scalarHostResult(node)) result.scalarHost = true
    return native && this.context.values.kind(node) === 'number' ? call(name('Float'), [result]) : result
  }

  private primitiveCall(
    node: ts.CallExpression, member: ts.PropertyAccessExpression | ts.ElementAccessExpression, scope: Scope,
    kind: 'number' | 'boolean' | 'bigint',
  ): Expression {
    const key = ts.isPropertyAccessExpression(member) ? member.name.text
      : ts.isStringLiteralLike(member.argumentExpression) ? member.argumentExpression.text : undefined
    const receiver = this.context.expressions.lower(member.expression, scope)
    if (kind === 'number') {
      return this.context.members.callDynamicMember(member, this.arguments(node, scope), receiver, scope)
    }
    if (!node.arguments.length && key === 'toString') return this.context.runtimeCall('toString', [receiver])
    if (!node.arguments.length && key === 'valueOf') return receiver
    if (kind === 'bigint' && key === 'toString') return this.context.members.callDynamicMember(member, this.arguments(node, scope), receiver, scope)
    if (kind === 'bigint' && key === 'toLocaleString') {
      return this.context.members.callDynamicMember(member, this.arguments(node, scope), receiver, scope)
    }
    if (key === 'hasOwnProperty') {
      return this.context.runtimeCall('primitiveOwn', [receiver, ...this.arguments(node, scope)])
    }
    return this.context.members.callDynamicMember(member, this.arguments(node, scope), receiver, scope)
  }

  private importWithOptions(
    operation: 'importProject' | 'importAttributes',
    specifier: ts.Expression, options: ts.Expression | undefined, targets: readonly Expression[], scope: Scope,
  ): Expression {
    const source = this.context.expressions.lower(specifier, scope)
    const attributes = options ? this.context.expressions.lower(options, scope) : this.context.runtimeCall('undefined', [])
    if (options && source.kind === 'name') {
      const saved = this.context.bindings.allocate('import_specifier')
      return {
        kind: 'sequence', first: { kind: 'assign-value', name: saved, value: source },
        last: this.context.runtimeCall(operation, [name(saved), attributes, ...targets]),
      }
    }
    return this.context.runtimeCall(operation, [source, attributes, ...targets])
  }

  stringCall(
    node: ts.CallExpression, member: ts.PropertyAccessExpression | ts.ElementAccessExpression,
    scope: Scope, receiver: Expression,
  ): Expression {
    if (this.context.values.kind(member.expression) === 'boxed-string') {
      return this.context.members.callDynamicMember(member, this.arguments(node, scope), receiver, scope)
    }
    const key = ts.isPropertyAccessExpression(member) ? member.name : member.argumentExpression
    if ((!ts.isIdentifier(key) || !ts.isPropertyAccessExpression(member)) && !ts.isStringLiteralLike(key)) {
      return this.context.members.callDynamicMember(member, this.arguments(node, scope), receiver, scope)
    }
    if (key.text === 'toUpperCase' || key.text === 'toLowerCase') {
      return this.context.runtimeCall('unicodeCase', [
        receiver, { kind: 'boolean', value: key.text === 'toUpperCase' }, ...this.arguments(node, scope),
      ])
    }
    const localizedCase = key.text === 'toLocaleLowerCase' || key.text === 'toLocaleUpperCase'
    const compare = key.text === 'localeCompare'
    if (localizedCase) this.context.runtime.add('intlCase')
    if (compare) this.context.runtime.add('intlCollator')
    const transform = new Map([
      ['split', 'Split'], ['replace', 'Replace'], ['replaceAll', 'ReplaceAll'], ['search', 'Search'],
    ]).get(key.text)
    const unicode = ['trimStart', 'trimEnd', 'normalize', 'isWellFormed', 'toWellFormed'].includes(key.text)
    const regexpMatch = key.text === 'match' || key.text === 'matchAll'
    if (regexpMatch) {
      return this.context.members.callDynamicMember(member, this.arguments(node, scope), receiver, scope)
    } else if (!localizedCase && !compare && !transform && !unicode && !stringMethods.has(key.text)) {
      return this.context.members.callDynamicMember(member, this.arguments(node, scope), receiver, scope)
    }
    const args = this.arguments(node, scope)
    const invoke = (value: Expression) => {
      if (transform) {
        this.context.runtime.add(transform === 'Split' ? 'stringSplit' : transform === 'Search' ? 'stringSearch' : 'stringReplace')
        return call(name('ts_runtime_string' + transform), [value, ...args])
      }
      if (unicode) return this.context.runtimeCall('stringUnicode', [{ kind: 'string', value: key.text }, value, ...args])
      if (localizedCase) return call(name('ts_runtime_intlCase'), [
        { kind: 'boolean', value: key.text === 'toLocaleUpperCase' }, value, ...args,
      ])
      if (compare) return call(name('ts_runtime_intlCompare'), [value, ...args])
      return this.context.members.stringOperation('stringMethod', [{ kind: 'string', value: key.text }, value, ...args])
    }
    if (receiver.kind === 'name' && args.length > 0) {
      const saved = this.context.bindings.allocate('string_receiver')
      return {
        kind: 'sequence', first: { kind: 'assign-value', name: saved, value: receiver },
        last: invoke(name(saved)),
      }
    }
    return invoke(receiver)
  }

  callRecordMember(
    node: ts.CallExpression, member: ts.PropertyAccessExpression | ts.ElementAccessExpression, scope: Scope,
    receiver = this.context.expressions.lower(member.expression, scope),
  ): Expression {
    return this.context.members.callDynamicMember(member, this.arguments(node, scope), receiver, scope)
  }

  arguments(node: ts.CallExpression | ts.NewExpression, scope: Scope, native?: NativeCall): Expression[] {
    const args = node.arguments ?? []
    const spread = args.find(ts.isSpreadElement)
    if (spread) {
      if (native) return unsupported(spread)
      return [{ kind: 'spread', value: this.arrayElements(args, scope) }]
    }
    const lowered = args.map((argument, index) => {
      const value = this.context.expressions.lower(argument, scope)
      if (native?.callbackParameters.has(index)) return this.context.runtimeCall('nativeCallback', [value])
      if (native?.outputParameters.has(index)) {
        this.context.runtime.add('nativeNumberOutput')
        return call(name('ts_runtime_nativeOutputRef'), [value])
      }
      return native?.integerParameters.has(index) && this.context.values.kind(argument) === 'number'
        ? call(name('Integer'), [value]) : value
    })
    return this.orderedValues(lowered, args, scope)
  }

  // AHK can read a bare variable when the call starts, after evaluating
  // later arguments. A by-value return fixes its value at the JS read site
  // without keeping a temporary reference alive beyond the expression.
  private orderedValues(values: Expression[], nodes: readonly ts.Expression[], scope: Scope) {
    if (scope.suspensionSites) return values
    let effect = false
    for (let i = values.length - 1; i >= 0; --i) {
      let value = values[i]!
      while (value.kind === 'group') value = value.value
      if (value.kind === 'name' && value.text && effect) {
        const node = nodes[i]!
        const decl = ts.isIdentifier(node) && this.context.bindings.isInitializedLocal(node)
          ? this.context.bindings.symbol(node).valueDeclaration : undefined
        if (!decl || !ts.isVariableDeclarationList(decl.parent) || !(decl.parent.flags & ts.NodeFlags.Const))
          values[i] = this.context.runtimeCall('snapshot', [value])
      }
      if (!effect && !inertOperand(value)) effect = true
    }
    return values
  }

  arrayElements(nodes: readonly ts.Expression[], scope: Scope): Expression {
    const hasSpread = nodes.some(ts.isSpreadElement)
    const holes: Expression[] = []
    const parts = nodes.map((element, index): Expression => {
      if (ts.isOmittedExpression(element)) {
        const value = this.context.runtimeCall('undefined', [])
        if (hasSpread) return this.context.runtimeCall('arrayWithHoles', [
          { kind: 'array', elements: [value] }, { kind: 'number', value: 0 },
        ])
        holes.push({ kind: 'number', value: index })
        return value
      }
      if (ts.isSpreadElement(element)) {
        this.context.runtime.add('iterator')
        return call(name('ts_runtime_iterableToArray'), [this.context.expressions.lower(element.expression, scope)])
      }
      const value = this.context.expressions.lower(element, scope)
      return hasSpread ? { kind: 'array', elements: [value] } : value
    })
    if (hasSpread) return this.context.runtimeCall('arrayConcat', parts)
    this.orderedValues(parts, nodes, scope)
    const array: Expression = { kind: 'array', elements: parts }
    return holes.length ? this.context.runtimeCall('arrayWithHoles', [array, ...holes]) : array
  }

  arrayCall(node: ts.CallExpression, member: ts.PropertyAccessExpression, scope: Scope, object?: Expression): Expression {
    const method = member.name.text
    if (!object) this.context.values.require(member.expression, 'array')
    const receiver = object ?? this.context.expressions.lower(member.expression, scope)
    if (method === 'values' || method === 'keys' || method === 'entries') {
      this.context.runtime.add('iterator')
      return call(name('ts_runtime_ArrayIterator'), [receiver, { kind: 'string', value: method }])
    }
    const helper = Object.hasOwn(arrayMethods, method) ? arrayMethods[method] : undefined
    if (helper) {
      if (Object.hasOwn(arrayMutationMethods, method)) this.context.runtime.add('arrayMutation')
      else if (method === 'reduce' || method === 'reduceRight') this.context.runtime.add('arrayReduce')
      else if (method === 'map' || method === 'filter' || method === 'forEach') this.context.runtime.add('arrayCallbacks')
      else if (method === 'slice') this.context.runtime.add('arraySlice')
      else if (method === 'sort' || method === 'toSorted') this.context.runtime.add('arraySort')
      else this.context.runtime.add('arrayMethods')
      const args = this.arguments(node, scope)
      const inline = inlineArrayCall(method, node, receiver, args, scope)
      if (inline) return inline
      const constantSlice = method === 'slice' && args.every(arg => arg.kind === 'number' ||
        (arg.kind === 'unary' && arg.operator === '-' && arg.operand.kind === 'number'))
      if (receiver.kind !== 'name' || !args.length || constantSlice) return call(name(helper), [receiver, ...args])
      const saved = this.context.bindings.allocate('array_receiver')
      return {
        kind: 'sequence', first: { kind: 'assign-value', name: saved, value: receiver },
        last: call(name(helper), [name(saved), ...args]),
      }
    }
    if (method === 'push') {
      return this.context.runtimeCall('arrayPush', [receiver, ...this.arguments(node, scope)])
    }
    return this.context.members.callDynamicMember(member, this.arguments(node, scope), receiver, scope)
  }

  sharedBufferClass(): Expression {
    this.context.runtime.add('sharedBuffer')
    return name('ts_runtime_SharedArrayBuffer')
  }

  byteStorageClass(kind: string): Expression {
    this.context.runtime.add(kind === 'DataView' ? 'dataView' : kind === 'ArrayBuffer' ? 'sharedBuffer' : 'byteArray')
    return name('ts_runtime_' + kind)
  }

  private dataViewCall(node: ts.CallExpression, method: string, object: ts.Expression, scope: Scope): Expression {
    const setter = method.startsWith('set')
    const format = (setter || method.startsWith('get')) && dataViewTypes.get(method.slice(3))
    if (!format) return unsupported(node.expression)
    this.context.runtime.add('dataView')
    const [type, width] = format
    const receiver = this.context.expressions.lower(object, scope)
    return call(name(setter ? 'ts_runtime_DataView_Write' : 'ts_runtime_DataView_Read'), [receiver,
      { kind: 'string', value: type }, { kind: 'number', value: width }, ...this.arguments(node, scope),
    ])
  }

  byteArrayCall(node: ts.CallExpression, method: string, receiver: Expression, scope: Scope): Expression {
    if (method === 'toString' && (ts.isPropertyAccessExpression(node.expression) || ts.isElementAccessExpression(node.expression))) {
      return this.context.members.callDynamicMember(node.expression, this.arguments(node, scope), receiver, scope)
    }
    if (typedArrayOperations.has(method)) {
      return this.context.runtimeCall('typedArrayOperation', [
        { kind: 'string', value: method }, receiver, ...this.arguments(node, scope),
      ])
    }
    const implementation = typedArrayDirectMethods.get(method)
    if (!implementation) return unsupported(node.expression)
    this.context.runtime.add('byteArray')
    return call(name(implementation), [receiver, ...this.arguments(node, scope)])
  }

  errorClass(node: ts.Expression): Expression | undefined {
    if (!ts.isIdentifier(node) || !Object.hasOwn(errorConstructors, node.text) ||
        !this.context.bindings.isStandard(node, node.text)) return
    this.context.runtime.add('errors')
    return name(errorConstructors[node.text]!)
  }

  errorOperation(helper: 'createError' | 'errorProperty' | 'errorSet',
    args: readonly Expression[],
  ): Expression {
    this.context.runtime.add('errors')
    return call(name('ts_runtime_' + helper), args)
  }

  errorMember(node: ts.PropertyAccessExpression | ts.ElementAccessExpression): Expression | undefined {
    const key = ts.isPropertyAccessExpression(node) ? node.name.text
      : ts.isStringLiteralLike(node.argumentExpression) ? node.argumentExpression.text : undefined
    if (!key || !['name', 'message', 'cause', 'stack', 'errors'].includes(key)) return
    return { kind: 'string', value: key }
  }
}
