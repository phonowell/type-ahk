import ts from 'typescript'
import { arrayMethods, arrayMutationMethods } from '../../array-methods.js'
import { call, member as memberExpression, name } from '../../ahk.js'
import type { Expression } from '../../ahk.js'
import { typedArrayOperations, typedArrays } from '../../typed-arrays.js'
import type { NativeCall } from '../bindings.js'
import { fail, unsupported } from '../diagnostic.js'
import type { Values } from '../values.js'
import type { Scope, LoweringContext } from './context.js'
import { errorConstructors, intlConstructors } from './builtins.js'
import { usesDynamicDispatch } from '../values.js'

const arrayCallbacks = {
  forEach: 'arrayEach',
  map: 'arrayMap',
  filter: 'arrayFilter',
} as const

const dateFields = ['FullYear', 'Month', 'Date', 'Hours', 'Minutes', 'Seconds', 'Milliseconds', 'Day']
const dateSetterWidths = [3, 2, 1, 4, 3, 2, 1]
const atomicIntegerOperations = new Map([
  ['load', 'load'], ['store', 'store'], ['exchange', 'exchange'], ['compareExchange', 'compareExchange'],
  ['add', '+'], ['sub', '-'], ['and', '&'], ['or', '|'], ['xor', '^'],
])

const stringMethods = new Set([
  'toString', 'valueOf', 'trim', 'at', 'charAt', 'charCodeAt', 'codePointAt',
  'slice', 'substring', 'indexOf', 'lastIndexOf', 'concat', 'includes', 'startsWith', 'endsWith', 'hasOwnProperty',
  'repeat', 'padStart', 'padEnd',
])

const dataViewTypes = new Map<string, [string, number]>([
  ['Int8', ['Char', 1]], ['Uint8', ['UChar', 1]],
  ['Int16', ['Short', 2]], ['Uint16', ['UShort', 2]],
  ['Int32', ['Int', 4]], ['Uint32', ['UInt', 4]],
  ['Float32', ['Float', 4]], ['Float64', ['Double', 8]],
  ['BigInt64', ['Int64', 8]], ['BigUint64', ['UInt64', 8]],
])

const mathMethods = new Set([
  'abs', 'acos', 'acosh', 'asin', 'asinh', 'atan', 'atanh', 'atan2', 'cbrt', 'ceil', 'clz32', 'cos', 'cosh',
  'exp', 'expm1', 'floor', 'fround', 'hypot', 'imul', 'log', 'log10', 'log1p', 'log2', 'max', 'min',
  'pow', 'random', 'round', 'sign', 'sin', 'sinh', 'sqrt', 'tan', 'tanh', 'trunc',
])

const intlMethods: ReadonlyMap<ReturnType<Values['kind']>, ReadonlyMap<string, string>> = new Map([
  ['intl-locale', new Map([['toString', 'ToString']])],
  ['intl-segmenter', new Map([['segment', 'Segment'], ['resolvedOptions', 'ResolvedOptions']])],
  ['intl-list-format', new Map([['format', 'Format'], ['formatToParts', 'FormatToParts'], ['resolvedOptions', 'ResolvedOptions']])],
  ['intl-number-format', new Map([['format', 'Format'], ['resolvedOptions', 'ResolvedOptions']])],
  ['intl-date-format', new Map([['format', 'Format'], ['formatToParts', 'FormatToParts'],
    ['formatRange', 'FormatRange'], ['formatRangeToParts', 'FormatRangeToParts'], ['resolvedOptions', 'ResolvedOptions']])],
  ['intl-collator', new Map([['compare', 'Compare'], ['resolvedOptions', 'ResolvedOptions']])],
  ['intl-plural-rules', new Map([['select', 'Select']])],
  ['intl-relative-time', new Map([['format', 'Format']])],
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
      const targets = dynamicImports.get(node)
      const [specifier, options] = node.arguments
      if (!targets || !specifier) return unsupported(node)
      if (projectWideImports.has(node)) {
        const lookup = this.context.namespaces.projectLookup(node.getSourceFile(), targets, aliases, indices)
        const source = call(name('ts_runtime_normalizeImportSpecifier'), [this.context.expressions.lower(specifier, scope)])
        return this.context.runtimeCall('importProject', [
          source, options ? this.context.expressions.lower(options, scope) : this.context.runtimeCall('undefined', []), name(lookup),
        ])
      }
      const namespaces = targets.map((target) => {
        const symbol = this.context.bindings.moduleSymbol(target.file)
        if (!symbol) return unsupported(specifier)
        const entry: Expression[] = [{ kind: 'number', value: target.index }, name(this.context.namespaces.accessor(symbol))]
        return entry
      })
      const hasJson = targets.some(({ file }) => file.fileName.endsWith('.json'))
      if (!options && !hasJson && ts.isStringLiteralLike(specifier)) {
        return call(name('ts_runtime_importModule'), namespaces[0]!)
      }
      const source = this.context.expressions.lower(specifier, scope)
      const entries = targets.map((target, index): Expression => ({
        kind: 'array', elements: [
          { kind: 'string', value: target.specifier }, ...namespaces[index]!,
          { kind: 'boolean', value: target.file.fileName.endsWith('.json') },
        ],
      }))
      if (!options && !hasJson) return call(name('ts_runtime_importSpecifier'), [source, ...entries])
      const attributes = options ? this.context.expressions.lower(options, scope) : this.context.runtimeCall('undefined', [])
      // AHK may defer reading a variable argument until the remaining arguments have been evaluated.
      if (options && source.kind === 'name') {
        const saved = this.context.bindings.allocate('import_specifier')
        return {
          kind: 'sequence', first: { kind: 'assign-value', name: saved, value: source },
          last: this.context.runtimeCall('importAttributes', [name(saved), attributes, ...entries]),
        }
      }
      return this.context.runtimeCall('importAttributes', [source, attributes, ...entries])
    }
    if (node.questionDotToken) return unsupported(node)
    const errorClass = this.errorClass(calleeNode)
    if (errorClass) return this.errorOperation('createError', [errorClass, ...this.arguments(node, scope)])
    if (scope.superHome && (ts.isPropertyAccessExpression(calleeNode) || ts.isElementAccessExpression(calleeNode)) &&
        calleeNode.expression.kind === ts.SyntaxKind.SuperKeyword) {
      return call({ kind: 'group', value: this.context.expressions.lower(calleeNode, scope) }, this.arguments(node, scope))
    }
    let identifier: ts.Identifier | undefined
    if (ts.isPropertyAccessExpression(calleeNode)) {
      const member = calleeNode
      const intl = this.intlConstructor(member)
      if (intl === 'NumberFormat' || intl === 'DateTimeFormat' || intl === 'Collator') {
        this.context.runtime.add(intlConstructors[intl])
        return call(name('ts_runtime_Intl' + intl), this.arguments(node, scope))
      }
      if (member.name.text === 'supportedValuesOf' && ts.isIdentifier(member.expression) &&
          this.context.bindings.isStandard(member.expression, 'Intl')) {
        return this.context.runtimeCall('intlSupportedValues', this.arguments(node, scope))
      }
      if (member.name.text === 'supportedLocalesOf') {
        const constructor = this.intlConstructor(member.expression)
        if (constructor && constructor !== 'Locale') {
          this.context.runtime.add(intlConstructors[constructor])
          return call(name('ts_runtime_intl' + constructor + 'SupportedLocales'), this.arguments(node, scope))
        }
      }
      if (ts.isIdentifier(member.expression) && this.context.bindings.isStandard(member.expression, 'Date')) {
        const helper = new Map([
          ['UTC', 'ts_runtime_dateUTC'], ['now', 'ts_runtime_dateNow'], ['parse', 'ts_runtime_dateParse'],
        ]).get(member.name.text)
        if (!helper) return unsupported(member.name)
        this.context.runtime.add('date')
        return call(name(helper), this.arguments(node, scope))
      }
      if (ts.isIdentifier(member.expression) && this.context.bindings.isStandard(member.expression, 'JSON')) {
        return this.jsonCall(node, member.name.text, scope)
      }
      if (ts.isIdentifier(member.expression) && this.context.bindings.isStandard(member.expression, 'Atomics')) {
        const operation = atomicIntegerOperations.get(member.name.text)
        if (operation !== undefined) {
          return this.context.runtimeCall('atomicInteger', [{ kind: 'string', value: operation }, ...this.arguments(node, scope)])
        }
        if (['wait', 'waitAsync', 'notify'].includes(member.name.text)) {
          return this.context.runtimeCall('atomicWait', [{ kind: 'string', value: member.name.text }, ...this.arguments(node, scope)])
        }
      }
      if (ts.isIdentifier(member.expression) && this.context.bindings.isStandard(member.expression, 'String') &&
          ['fromCharCode', 'fromCodePoint', 'raw'].includes(member.name.text)) {
        return this.context.runtimeCall('stringConstruct', [
          { kind: 'string', value: member.name.text }, ...this.arguments(node, scope),
        ])
      }
      if (ts.isIdentifier(member.expression) && this.context.bindings.isStandard(member.expression, 'Math')) {
        if (!mathMethods.has(member.name.text)) return unsupported(member.name)
        return this.context.runtimeCall('math', [{ kind: 'string', value: member.name.text }, ...this.arguments(node, scope)])
      }
      if (ts.isIdentifier(member.expression) && this.context.bindings.isStandard(member.expression, 'Symbol')) {
        const key = member.name.text
        if (key === 'for' || key === 'keyFor') {
          return this.context.runtimeCall('symbolRegistry', [{ kind: 'string', value: key }, ...this.arguments(node, scope)])
        }
      }
      if (ts.isIdentifier(member.expression) && this.context.bindings.isStandard(member.expression, 'Number')) {
        const method = member.name.text
        if (method === 'parseInt' || method === 'parseFloat') {
          return this.context.runtimeCall('globalNumber', [{ kind: 'string', value: method }, ...this.arguments(node, scope)])
        }
        if (method === 'isInteger' || method === 'isSafeInteger') {
          this.context.runtime.add('numberSpecial')
          return call(name('ts_runtime_numberIsInteger'), [
            { kind: 'boolean', value: method === 'isSafeInteger' }, ...this.arguments(node, scope),
          ])
        }
        if (method !== 'isNaN' && method !== 'isFinite') return unsupported(member.name)
        this.context.runtime.add('numberSpecial')
        const predicate = member.name.text === 'isNaN' ? 'IsNaN' : 'IsFinite'
        return call(name('ts_runtime_number' + predicate), this.arguments(node, scope))
      }
      if (ts.isIdentifier(member.expression) && this.context.bindings.isStandard(member.expression, 'BigInt') &&
          (member.name.text === 'asIntN' || member.name.text === 'asUintN')) {
        this.context.runtime.add('bigintConversion')
        return call(name('ts_runtime_bigIntWidth'), [
          { kind: 'boolean', value: member.name.text === 'asIntN' }, ...this.arguments(node, scope),
        ])
      }
      if (ts.isIdentifier(member.expression) && this.context.bindings.isStandard(member.expression, 'Object')) {
        if (['freeze', 'seal', 'preventExtensions', 'isFrozen', 'isSealed', 'isExtensible'].includes(member.name.text)) {
          return this.context.runtimeCall('recordIntegrity', [
            { kind: 'string', value: member.name.text }, ...this.arguments(node, scope),
          ])
        }
        const entryOperation = new Map([
          ['assign', 'Assign'], ['fromEntries', 'FromEntries'], ['groupBy', 'GroupBy'],
          ['getOwnPropertyNames', 'GetOwnNames'], ['getOwnPropertySymbols', 'GetOwnSymbols'],
          ['getOwnPropertyDescriptors', 'GetOwnDescriptors'],
        ]).get(member.name.text)
        if (entryOperation) {
          this.context.runtime.add('objectEntries')
          return call(name('ts_runtime_object' + entryOperation), this.arguments(node, scope))
        }
        if (member.name.text === 'is') return this.context.runtimeCall('sameValue', this.arguments(node, scope))
        if (['keys', 'values', 'entries'].includes(member.name.text)) {
          this.context.runtime.add('recordKeys')
          return this.context.runtimeCall('objectEnumerable', [...this.arguments(node, scope), {
            kind: 'string', value: member.name.text,
          }])
        }
        const operation = new Map([
          ['create', 'objectCreate'], ['getPrototypeOf', 'objectGetPrototype'],
          ['setPrototypeOf', 'objectSetPrototype'], ['hasOwn', 'objectHasOwn'],
        ]).get(member.name.text)
        const descriptorOperation = member.name.text === 'create' && node.arguments.length === 2
          ? 'objectCreateWithDescriptors' : new Map([
            ['defineProperty', 'objectDefineProperty'], ['defineProperties', 'objectDefineProperties'],
            ['getOwnPropertyDescriptor', 'objectGetOwnPropertyDescriptor'],
          ]).get(member.name.text)
        if (descriptorOperation) {
          this.context.runtime.add('propertyDescriptors')
          return call(name('ts_runtime_' + descriptorOperation), this.arguments(node, scope))
        }
        if (operation) {
          this.context.runtime.add('objectPrototype')
          return call(name('ts_runtime_' + operation), this.arguments(node, scope))
        }
      }
      if (ts.isIdentifier(member.expression) && this.context.bindings.isStandard(member.expression, 'Reflect') &&
          ['apply', 'defineProperty', 'deleteProperty', 'get', 'getOwnPropertyDescriptor', 'getPrototypeOf', 'has',
            'isExtensible', 'ownKeys', 'preventExtensions', 'set', 'setPrototypeOf'].includes(member.name.text)) {
        return this.context.runtimeCall('reflect', [{ kind: 'string', value: member.name.text }, ...this.arguments(node, scope)])
      }
      if (member.name.text === 'groupBy' && ts.isIdentifier(member.expression) &&
          this.context.bindings.isStandard(member.expression, 'Map')) {
        this.context.runtime.add('objectEntries')
        return call(name('ts_runtime_mapGroupBy'), this.arguments(node, scope))
      }
      if (ts.isIdentifier(member.expression) && this.context.bindings.isStandard(member.expression, member.expression.text)) {
        const owner = member.expression.text
        const args = () => this.arguments(node, scope)
        if (Object.hasOwn(typedArrays, owner) && member.name.text === 'of') {
          return call(this.byteStorageClass(owner), [call(name('Array'), args())])
        }
        if (Object.hasOwn(typedArrays, owner) && member.name.text === 'from') {
          return call(this.byteStorageClass(owner), [this.context.runtimeCall('arrayFrom', args())])
        }
        if (owner === 'ArrayBuffer' && member.name.text === 'isView') {
          this.context.runtime.add('byteArray')
          this.context.runtime.add('dataView')
          return call(name('ts_runtime_isView'), args())
        }
      }
      if (ts.isIdentifier(member.expression) && this.context.bindings.isStandard(member.expression, 'Array')) {
        if (member.name.text === 'from') return this.context.runtimeCall('arrayFrom', this.arguments(node, scope))
        if (member.name.text === 'of') return call(name('Array'), this.arguments(node, scope))
        if (member.name.text === 'isArray' && node.arguments.length === 1) {
          return this.context.expressions.binary('is', this.context.expressions.lower(node.arguments[0]!, scope), name('Array'))
        }
      }
      if (ts.isIdentifier(member.expression) && this.context.bindings.isStandard(member.expression, 'Promise')) {
        const method = member.name.text
        if (['all', 'allSettled', 'any', 'race', 'withResolvers'].includes(method)) {
          this.context.runtime.add(method === 'all' || method === 'allSettled' ? 'promiseMethods' : 'promiseCombinators')
          return call(name('ts_runtime_promise' + method[0]!.toUpperCase() + method.slice(1)), this.arguments(node, scope))
        }
        if (member.name.text !== 'resolve' && member.name.text !== 'reject') return unsupported(member)
        this.context.runtime.add('async')
        return call(name(member.name.text === 'resolve' ? 'ts_runtime_promiseResolve' : 'ts_runtime_promiseReject'),
          this.arguments(node, scope))
      }
      identifier = this.context.bindings.namespaceMember(calleeNode)
      if (!identifier) {
        const member = calleeNode
        const receiver = ts.isPrivateIdentifier(member.name) ? 'instance' : this.context.values.kind(member.expression)
        const methods = intlMethods.get(receiver)
        if (methods) {
          const method = methods.get(member.name.text)
          if (!method) return unsupported(member)
          return call(memberExpression(this.context.expressions.lower(member.expression, scope), method), this.arguments(node, scope))
        }
        if (receiver === 'date') return this.dateCall(node, member.name.text, member.expression, scope)
        if (receiver === 'data-view') return this.dataViewCall(node, member.name.text, member.expression, scope)
        if (receiver === 'byte-array') {
          return this.byteArrayCall(node, member.name.text, this.context.expressions.lower(member.expression, scope), scope)
        }
        if (receiver === 'shared-buffer' && ['slice', 'resize', 'grow', 'transfer', 'transferToFixedLength'].includes(member.name.text)) {
          return call(memberExpression(this.context.expressions.lower(member.expression, scope), member.name.text), this.arguments(node, scope))
        }
        if (usesDynamicDispatch(receiver)) {
          return this.context.members.callDynamicMember(member, this.arguments(node, scope), this.context.expressions.lower(member.expression, scope), scope)
        }
        if (receiver === 'promise') {
          this.context.runtime.add('async')
          const promise = this.context.expressions.lower(member.expression, scope)
          const args = this.arguments(node, scope)
          if (member.name.text === 'then') return call(name('ts_runtime_promiseThen'), [promise, ...args])
          if (member.name.text === 'catch') {
            return call(name('ts_runtime_promiseThen'), [promise, { kind: 'boolean', value: false }, ...args])
          }
          if (member.name.text === 'finally') {
            this.context.runtime.add('promiseMethods')
            return call(name('ts_runtime_promiseFinally'), [promise, ...args])
          }
          return unsupported(member.name)
        }
        if (receiver === 'iterator' || receiver === 'async-iterator') {
          const method = { next: 'Next', return: 'Close', throw: 'Raise' }[member.name.text]
          if (!method) return unsupported(member.name)
          return call(memberExpression(this.context.expressions.lower(member.expression, scope), method), this.arguments(node, scope))
        }
        if (receiver === 'regexp') {
          const method = { exec: 'Exec', test: 'Test' }[member.name.text]
          if (!method) return unsupported(member.name)
          return call(memberExpression(this.context.expressions.lower(member.expression, scope), method), this.arguments(node, scope))
        }
        if (receiver === 'instance' || receiver === 'constructor') {
          const callee = this.context.classes.classAccess(member, this.context.expressions.lower(member.expression, scope))
          return call(this.context.bindings.isMethod(member.name) ? callee : { kind: 'group', value: callee }, this.arguments(node, scope))
        }
        if (receiver === 'callable' && ts.isIdentifier(member.name) && this.context.bindings.isStandard(member.name, 'call')) {
          return this.context.runtimeCall('callWithReceiver', [
            this.context.expressions.lower(member.expression, scope), ...this.arguments(node, scope),
          ])
        }
        if (receiver === 'callable' && member.name.text === 'toString') {
          return this.context.members.callDynamicMember(member, this.arguments(node, scope), this.context.expressions.lower(member.expression, scope), scope)
        }
        if (receiver === 'record') return this.callRecordMember(node, member, scope)
        if (receiver === 'error' && member.name.text === 'toString') {
          return this.errorOperation('errorString', [this.context.expressions.lower(member.expression, scope), ...this.arguments(node, scope)])
        }
        if (receiver === 'keyed-collection') {
          return this.keyedCollectionCall(node, member, scope, this.context.expressions.lower(member.expression, scope))
        }
        if (receiver === 'string' || receiver === 'boxed-string') {
          return this.stringCall(node, member, scope, this.context.expressions.lower(member.expression, scope))
        }
        if (receiver === 'number' || receiver === 'boolean' || receiver === 'bigint') {
          return this.primitiveCall(node, member, scope, receiver)
        }
        return this.arrayCall(node, member, scope)
      }
      if (calleeNode.questionDotToken) return unsupported(calleeNode)
    } else if (ts.isElementAccessExpression(calleeNode)) {
      const member = calleeNode
      const kind = this.context.values.kind(member.expression)
      if (ts.isStringLiteralLike(member.argumentExpression)) {
        if (ts.isIdentifier(member.expression) && this.context.bindings.isStandard(member.expression, 'JSON')) {
          return this.jsonCall(node, member.argumentExpression.text, scope)
        }
        if (kind === 'data-view') return this.dataViewCall(node, member.argumentExpression.text, member.expression, scope)
        if (kind === 'shared-buffer' && ['slice', 'resize', 'grow', 'transfer', 'transferToFixedLength'].includes(member.argumentExpression.text)) {
          return call(memberExpression(this.context.expressions.lower(member.expression, scope), member.argumentExpression.text), this.arguments(node, scope))
        }
      }
      if (kind === 'callable' && ts.isStringLiteralLike(member.argumentExpression) &&
          member.argumentExpression.text === 'toString') {
        return this.context.members.callDynamicMember(member, this.arguments(node, scope), this.context.expressions.lower(member.expression, scope), scope)
      }
      if (kind === 'date' && ts.isStringLiteralLike(member.argumentExpression)) {
        return this.dateCall(node, member.argumentExpression.text, member.expression, scope)
      }
      if (usesDynamicDispatch(kind)) {
        return this.context.members.callDynamicMember(member, this.arguments(node, scope), this.context.expressions.lower(member.expression, scope), scope)
      }
      if (kind === 'keyed-collection') {
        return this.keyedCollectionCall(node, member, scope, this.context.expressions.lower(member.expression, scope))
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
        const key = this.context.classes.classBracketKey(member, scope)
        const callee = key ? call(name('ts_runtime_classCallTarget'), [receiver, key]) : this.context.classes.classAccess(member, receiver)
        const direct = !key && this.context.bindings.isMethod(member.argumentExpression)
        return call(direct ? callee : { kind: 'group', value: callee }, this.arguments(node, scope))
      }
    } else if (ts.isIdentifier(calleeNode)) {
      identifier = calleeNode
    }
    if (identifier && ['parseInt', 'parseFloat', 'isNaN', 'isFinite'].includes(identifier.text) &&
        this.context.bindings.isStandard(identifier, identifier.text)) {
      return this.context.runtimeCall('globalNumber', [{ kind: 'string', value: identifier.text }, ...this.arguments(node, scope)])
    }
    if (identifier && ['encodeURI', 'encodeURIComponent', 'decodeURI', 'decodeURIComponent'].includes(identifier.text) &&
        this.context.bindings.isStandard(identifier, identifier.text)) {
      return this.context.runtimeCall('uri', [{ kind: 'string', value: identifier.text }, ...this.arguments(node, scope)])
    }
    if (identifier && this.context.bindings.isStandard(identifier, 'Number')) {
      this.context.runtime.add('arithmetic')
      return call(name('ts_runtime_numberConvert'), this.arguments(node, scope))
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
    if (!native && usesDynamicDispatch(this.context.values.kind(calleeNode))) {
      const callback = this.context.bindings.allocate('callback')
      return {
        kind: 'sequence', first: { kind: 'assign-value', name: callback, value: callee },
        last: this.context.members.dynamicOperation('Invoke', [name(callback), this.context.runtimeCall('undefined', []), ...this.arguments(node, scope)]),
      }
    }
    if (!native) this.context.values.require(calleeNode, 'callable')
    if (native?.runtime) this.context.runtime.add(native.runtime)
    const args = this.arguments(node, scope, native)
    if (native?.runtime === 'webView') args[0] = this.context.webViewPage(node)
    const result = call(callee, args)
    return native && this.context.values.kind(node) === 'number' ? call(name('Float'), [result]) : result
  }

  private primitiveCall(
    node: ts.CallExpression, member: ts.PropertyAccessExpression | ts.ElementAccessExpression, scope: Scope,
    kind: 'number' | 'boolean' | 'bigint',
  ): Expression {
    const key = ts.isPropertyAccessExpression(member) ? member.name.text
      : ts.isStringLiteralLike(member.argumentExpression) ? member.argumentExpression.text : undefined
    const receiver = this.context.expressions.lower(member.expression, scope)
    if (!node.arguments.length && key === 'toString') return this.context.runtimeCall('toString', [receiver])
    if (!node.arguments.length && key === 'valueOf') return receiver
    if (kind !== 'boolean' && key === 'toLocaleString') {
      this.context.runtime.add('intlNumberFormat')
      const args = this.arguments(node, scope)
      if (receiver.kind !== 'name' || !args.length) return call(name('ts_runtime_intlNumericString'), [receiver, ...args])
      const saved = this.context.bindings.allocate('locale_number')
      return {
        kind: 'sequence', first: { kind: 'assign-value', name: saved, value: receiver },
        last: call(name('ts_runtime_intlNumericString'), [name(saved), ...args]),
      }
    }
    if (key === 'hasOwnProperty') {
      return this.context.runtimeCall('primitiveOwn', [receiver, ...this.arguments(node, scope)])
    }
    if (kind === 'number' && (key === 'toExponential' || key === 'toFixed')) {
      const args = this.arguments(node, scope)
      const method = { kind: 'string', value: key } as const
      if (receiver.kind === 'name' && args.length) {
        const saved = this.context.bindings.allocate('number_receiver')
        return {
          kind: 'sequence', first: { kind: 'assign-value', name: saved, value: receiver },
          last: this.context.runtimeCall('numberFormat', [method, name(saved), ...args]),
        }
      }
      return this.context.runtimeCall('numberFormat', [method, receiver, ...args])
    }
    return unsupported(member)
  }

  stringCall(
    node: ts.CallExpression, member: ts.PropertyAccessExpression | ts.ElementAccessExpression,
    scope: Scope, receiver: Expression,
  ): Expression {
    const key = ts.isPropertyAccessExpression(member) ? member.name : member.argumentExpression
    if ((!ts.isIdentifier(key) || !ts.isPropertyAccessExpression(member)) &&
        !ts.isStringLiteralLike(key)) return unsupported(key)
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
      const pattern = node.arguments[0]
      if (!pattern || ts.isSpreadElement(pattern) || this.context.values.kind(pattern) !== 'regexp') return unsupported(node)
    } else if (!localizedCase && !compare && !transform && !unicode && !stringMethods.has(key.text)) return unsupported(key)
    const args = this.arguments(node, scope)
    const invoke = (value: Expression) => {
      if (regexpMatch) return this.context.runtimeCall(key.text === 'matchAll' ? 'regexpMatchAll' : 'regexpMatch', [value, ...args])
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
    if (ts.isElementAccessExpression(member) && this.context.values.kind(member.argumentExpression) === 'symbol') {
      return this.context.members.callDynamicMember(member, this.arguments(node, scope), receiver, scope)
    }
    const { target } = this.context.records.recordField(member, receiver, scope)
    if (scope.suspensionSites) {
      this.context.runtime.add('recordCall')
      const method = call(name('ts_runtime_bindRecordCall'), [target.object, target.index])
      return call({ kind: 'group', value: method }, this.arguments(node, scope))
    }
    return this.context.runtimeCall('recordCall', [target.object, target.index, ...this.arguments(node, scope)])
  }

  keyedCollectionCall(
    node: ts.CallExpression, member: ts.PropertyAccessExpression | ts.ElementAccessExpression,
    scope: Scope, receiver: Expression,
  ): Expression {
    const methods = {
      get: 'Get', set: 'Set', add: 'Add', has: 'Has', delete: 'Delete', clear: 'Clear',
      keys: 'Keys', values: 'Values', entries: 'Entries', forEach: 'ForEach',
    } as const
    const key = ts.isPropertyAccessExpression(member) ? member.name.text
      : ts.isStringLiteralLike(member.argumentExpression) ? member.argumentExpression.text : undefined
    const method = key && Object.hasOwn(methods, key) ? methods[key as keyof typeof methods]
      : ts.isElementAccessExpression(member) && this.context.classes.wellKnownSymbol(member.argumentExpression) === 'iterator'
        ? 'ts_runtime_symbol_iterator' : undefined
    if (!method) return unsupported(member)
    this.context.runtime.add('keyedCollections')
    return call(memberExpression(receiver, method), this.arguments(node, scope))
  }

  arguments(node: ts.CallExpression | ts.NewExpression, scope: Scope, native?: NativeCall): Expression[] {
    const args = node.arguments ?? []
    const spread = args.find(ts.isSpreadElement)
    if (spread) {
      if (native) return unsupported(spread)
      return [{ kind: 'spread', value: this.arrayElements(args, scope) }]
    }
    return args.map((argument, index) => {
      const value = this.context.expressions.lower(argument, scope)
      if (native?.callbackParameters.has(index)) return this.context.runtimeCall('nativeCallback', [value])
      if (native?.outputParameters.has(index)) {
        this.context.runtime.add('nativeNumberOutput')
        return call(name('ts_runtime_nativeOutputRef'), [value])
      }
      return native?.integerParameters.has(index) && this.context.values.kind(argument) === 'number'
        ? call(name('Integer'), [value]) : value
    })
  }

  intlConstructor(node: ts.Expression): keyof typeof intlConstructors | undefined {
    if (!ts.isPropertyAccessExpression(node) || !ts.isIdentifier(node.expression) ||
        !this.context.bindings.isStandard(node.expression, 'Intl')) return
    if (Object.hasOwn(intlConstructors, node.name.text)) return node.name.text as keyof typeof intlConstructors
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
        const kind = this.context.values.kind(element.expression)
        if (kind === 'array') return this.context.runtimeCall('arraySnapshot', [this.context.expressions.lower(element.expression, scope)])
        if (usesDynamicDispatch(kind) || kind === 'string' || kind === 'iterator' || this.context.values.isIterable(element.expression)) {
          this.context.runtime.add('iterator')
          return call(name('ts_runtime_iterableToArray'), [this.context.expressions.lower(element.expression, scope)])
        }
        return unsupported(element.expression)
      }
      const value = this.context.expressions.lower(element, scope)
      return hasSpread ? { kind: 'array', elements: [value] } : value
    })
    if (hasSpread) return this.context.runtimeCall('arrayConcat', parts)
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
      else if (method === 'slice') this.context.runtime.add('arraySlice')
      else if (method === 'sort' || method === 'toSorted') this.context.runtime.add('arraySort')
      else this.context.runtime.add('arrayMethods')
      const args = this.arguments(node, scope)
      if (receiver.kind !== 'name' || !args.length) return call(name(helper), [receiver, ...args])
      const saved = this.context.bindings.allocate('array_receiver')
      return {
        kind: 'sequence', first: { kind: 'assign-value', name: saved, value: receiver },
        last: call(name(helper), [name(saved), ...args]),
      }
    }
    if (method === 'push') {
      const values = node.arguments.map((argument) => {
        return this.context.expressions.lower(argument, scope)
      })
      return this.context.runtimeCall('arrayPush', [receiver, ...values])
    }
    if (method !== 'forEach' && method !== 'map' && method !== 'filter') return unsupported(member.name)
    const [callback] = node.arguments
    if (!callback || node.arguments.length !== 1) {
      return fail(node, `Array ${method} takes one callback.`)
    }
    this.context.values.kind(node)
    return this.context.runtimeCall(arrayCallbacks[method], [receiver, this.context.functions.callback(callback, scope)])
  }

  sharedBufferClass(): Expression {
    this.context.runtime.add('sharedBuffer')
    return name('ts_runtime_SharedArrayBuffer')
  }

  byteStorageClass(kind: string): Expression {
    this.context.runtime.add(kind === 'DataView' ? 'dataView' : kind === 'ArrayBuffer' ? 'sharedBuffer' : 'byteArray')
    return name('ts_runtime_' + kind)
  }

  private jsonCall(node: ts.CallExpression, method: string, scope: Scope): Expression {
    if (method !== 'parse' && method !== 'stringify') return unsupported(node.expression)
    this.context.runtime.add('json')
    return call(name(method === 'parse' ? 'ts_runtime_jsonParse' : 'ts_runtime_jsonStringify'), this.arguments(node, scope))
  }

  private dataViewCall(node: ts.CallExpression, method: string, object: ts.Expression, scope: Scope): Expression {
    const setter = method.startsWith('set')
    const format = (setter || method.startsWith('get')) && dataViewTypes.get(method.slice(3))
    if (!format) return unsupported(node.expression)
    this.context.runtime.add('dataView')
    const [type, width] = format
    const receiver = this.context.expressions.lower(object, scope)
    return call(memberExpression(receiver, setter ? 'Write' : 'Read'), [
      { kind: 'string', value: type }, { kind: 'number', value: width }, ...this.arguments(node, scope),
    ])
  }

  byteArrayCall(node: ts.CallExpression, method: string, receiver: Expression, scope: Scope): Expression {
    if (typedArrayOperations.has(method)) {
      return this.context.runtimeCall('typedArrayOperation', [
        { kind: 'string', value: method }, receiver, ...this.arguments(node, scope),
      ])
    }
    if (!['at', 'slice', 'subarray', 'set', 'keys', 'values', 'entries'].includes(method)) return unsupported(node.expression)
    this.context.runtime.add('byteArray')
    return call(memberExpression(receiver, method), this.arguments(node, scope))
  }

  dateClass(): Expression {
    this.context.runtime.add('date')
    return name('ts_runtime_Date')
  }

  private dateCall(node: ts.CallExpression, method: string, receiver: ts.Expression, scope: Scope): Expression {
    this.context.runtime.add('date')
    const value = this.context.expressions.lower(receiver, scope)
    const args = this.arguments(node, scope)
    const defaults = { toLocaleString: 'all', toLocaleDateString: 'date', toLocaleTimeString: 'time' } as const
    if (Object.hasOwn(defaults, method)) {
      this.context.runtime.add('intlDateFormat')
      const mode = { kind: 'string', value: defaults[method as keyof typeof defaults] } as const
      if (value.kind !== 'name' || !args.length) return call(name('ts_runtime_intlDateString'), [mode, value, ...args])
      const saved = this.context.bindings.allocate('locale_date')
      return {
        kind: 'sequence', first: { kind: 'assign-value', name: saved, value },
        last: call(name('ts_runtime_intlDateString'), [mode, name(saved), ...args]),
      }
    }
    const access = /^(get|set)(UTC)?(.+)$/.exec(method)
    const field = access && dateFields.indexOf(access[3]!)
    if (access && field !== null && field >= 0) {
      const index = { kind: 'number', value: field + 1 } as const
      const local = { kind: 'boolean', value: !access[2] } as const
      if (access[1] === 'get') return call(memberExpression(value, 'DateField'), [index, local, ...args])
      const width = dateSetterWidths[field]
      if (width !== undefined) return call(memberExpression(value, 'SetFields'), [
        index, { kind: 'number', value: width }, local, ...args,
      ])
    }
    if (method === 'getTimezoneOffset') return call(memberExpression(value, 'DateField'), [
      { kind: 'number', value: 0 }, { kind: 'boolean', value: true }, ...args,
    ])
    if (method === 'getTime' || method === 'valueOf') return call(memberExpression(value, 'GetTime'), args)
    if (method === 'toISOString' || method === 'toJSON' || method === 'setTime') return call(memberExpression(value, method), args)
    if (['toString', 'toDateString', 'toTimeString', 'toUTCString', 'toGMTString'].includes(method)) {
      return call(memberExpression(value, 'FormatDate'), [
        { kind: 'string', value: method === 'toGMTString' ? 'toUTCString' : method }, ...args,
      ])
    }
    return unsupported(node)
  }

  errorClass(node: ts.Expression): Expression | undefined {
    if (!ts.isIdentifier(node) || !Object.hasOwn(errorConstructors, node.text) ||
        !this.context.bindings.isStandard(node, node.text)) return
    this.context.runtime.add('errors')
    return name(errorConstructors[node.text]!)
  }

  errorOperation(helper: 'createError' | 'errorProperty' | 'errorSet' | 'errorString',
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
