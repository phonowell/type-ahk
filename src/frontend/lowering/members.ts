import ts from 'typescript'
import { call, member, name } from '../../ahk.js'
import type { Expression, IndexedValue, MemberValue } from '../../ahk.js'
import { unsupported } from '../diagnostic.js'
import type { Scope, LoweringContext } from './context.js'
import { usesDynamicDispatch, usesDynamicProperties } from '../values.js'
import { arrayMethods } from '../../array-methods.js'

export class MemberLowering {
  constructor(private readonly context: Pick<LoweringContext,
    'bindings' | 'calls' | 'classes' | 'expressions' | 'records' | 'runtime' | 'runtimeCall' | 'values'
  >) {}

  chain(node: ts.Expression, scope: Scope, use: (value: Expression) => Expression): Expression {
    if (!ts.isOptionalChain(node)) return use(this.context.expressions.lower(node, scope))
    if (ts.isNonNullExpression(node)) return this.chain(node.expression, scope, use)
    if (ts.isCallExpression(node)) {
      let member: ts.Expression = node.expression
      if (node.questionDotToken) {
        while (ts.isParenthesizedExpression(member) || ts.isNonNullExpression(member)) member = member.expression
      }
      if (ts.isPropertyAccessExpression(member) || ts.isElementAccessExpression(member)) {
        const kind = ts.isPropertyAccessExpression(member) && ts.isPrivateIdentifier(member.name)
          ? 'instance' : this.context.values.kind(member.expression, true)
        if (usesDynamicProperties(kind)) {
          const invoke = (receiver: Expression) =>
            this.callDynamicMember(member, this.context.calls.arguments(node, scope), receiver, scope, use, !!node.questionDotToken)
          return this.chain(member.expression, scope, (receiver) =>
            member.questionDotToken ? this.context.expressions.guard(receiver, this.context.runtimeCall('undefined', []), invoke) : invoke(receiver))
        }
        if (kind === 'string' || kind === 'boxed-string') {
          const invoke = (receiver: Expression) => use(this.context.calls.stringCall(node, member, scope, receiver))
          return this.chain(member.expression, scope, (receiver) =>
            member.questionDotToken ? this.context.expressions.guard(receiver, this.context.runtimeCall('undefined', []), invoke) : invoke(receiver))
        }
        if (kind === 'record' || kind === 'array' || kind === 'instance' || kind === 'constructor' || kind === 'keyed-collection') {
          return this.chainMemberCall(node, member, kind, scope, use)
        }
      }
    }
    const next = (receiver: Expression) => {
      const access = (value: Expression) => {
        if (!ts.isCallExpression(node)) return use(this.readMember(node, scope, value))
        const args = this.context.calls.arguments(node, scope)
        return use(usesDynamicDispatch(this.context.values.kind(node.expression, true))
          ? this.dynamicOperation('Invoke', [value, this.context.runtimeCall('undefined', []), ...args]) : call(value, args))
      }
      return node.questionDotToken ? this.context.expressions.guard(receiver, this.context.runtimeCall('undefined', []), access) : access(receiver)
    }
    return this.chain(node.expression, scope, next)
  }

  private chainMemberCall(
    node: ts.CallExpression, member: ts.PropertyAccessExpression | ts.ElementAccessExpression,
    kind: 'record' | 'array' | 'instance' | 'constructor' | 'keyed-collection', scope: Scope, use: (value: Expression) => Expression,
  ): Expression {
    const invoke = (receiver: Expression): Expression => {
      if (kind === 'array' && ts.isPropertyAccessExpression(member)) {
        return use(this.context.calls.arrayCall(node, member, scope, receiver))
      }
      if (kind === 'keyed-collection') return use(this.context.calls.keyedCollectionCall(node, member, scope, receiver))
      if (kind === 'record' && !node.questionDotToken) {
        return use(this.context.calls.callRecordMember(node, member, scope, receiver))
      }
      let callback: Expression
      let method = false
      if (kind === 'record') {
        const { target } = this.context.records.recordField(member, receiver, scope)
        this.context.runtime.add('recordCall')
        callback = call(name('ts_runtime_bindRecordCall'), [target.object, target.index, { kind: 'boolean', value: true }])
      } else if (kind === 'array') {
        callback = this.readMember(member, scope, receiver)
      } else {
        const bracketKey = this.context.classes.classBracketKey(member, scope)
        if (bracketKey) {
          callback = call(name('ts_runtime_classCallTarget'), [receiver, bracketKey])
        } else {
          const property = this.context.classes.classAccess(member, receiver)
          const key = ts.isPropertyAccessExpression(member) ? member.name : member.argumentExpression
          method = this.context.bindings.isMethod(key)
          callback = method && node.questionDotToken ? call(name('ObjBindMethod'), [
            property.object, { kind: 'string', value: property.property },
          ]) : property
        }
      }
      const apply = (value: Expression) => use(call({ kind: 'group', value }, this.context.calls.arguments(node, scope)))
      if (node.questionDotToken) return this.context.expressions.guard(callback, this.context.runtimeCall('undefined', []), apply)
      return method ? use(call(callback, this.context.calls.arguments(node, scope))) : apply(callback)
    }
    return this.chain(member.expression, scope, (receiver) =>
      member.questionDotToken ? this.context.expressions.guard(receiver, this.context.runtimeCall('undefined', []), invoke) : invoke(receiver))
  }

  readMember(
    node: ts.PropertyAccessExpression | ts.ElementAccessExpression, scope: Scope, receiver: Expression,
  ): Expression {
    if (ts.isPropertyAccessExpression(node) && ts.isPrivateIdentifier(node.name)) {
      const target = this.context.classes.classAccess(node, receiver)
      return this.context.bindings.isMethod(node.name) ? this.readClassMethod(target) : target
    }
    const native = ts.isPropertyAccessExpression(node) ? this.context.bindings.nativeMember(node) : undefined
    if (native?.kind === 'value') {
      const value = member(receiver, native.name)
      return this.context.values.kind(node) === 'number' ? call(name('Float'), [value]) : value
    }
    if (native?.kind === 'function') return call(name('ObjBindMethod'), [receiver, { kind: 'string', value: native.name }])
    const kind = this.context.values.kind(node.expression, ts.isOptionalChain(node))
    if (kind === 'intl-locale') {
      const key = ts.isPropertyAccessExpression(node) ? node.name.text
        : ts.isStringLiteralLike(node.argumentExpression) ? node.argumentExpression.text : undefined
      const properties = new Map([['language', 'Language'], ['script', 'Script'], ['region', 'Region'], ['baseName', 'BaseName']])
      const property = key && properties.get(key)
      return property ? member(receiver, property) : unsupported(node)
    }
    if (kind === 'number') {
      const key = ts.isPropertyAccessExpression(node) ? node.name.text
        : ts.isStringLiteralLike(node.argumentExpression) ? node.argumentExpression.text : undefined
      if (key === 'toString') return this.context.runtimeCall('numberToStringMethod', [receiver])
    }
    if (kind === 'symbol') {
      const key = ts.isPropertyAccessExpression(node) ? node.name.text
        : ts.isStringLiteralLike(node.argumentExpression) ? node.argumentExpression.text : undefined
      if (key === 'description') return member(receiver, 'Description')
      return this.dynamicOperation('Read', [receiver, this.dynamicKey(node, scope)])
    }
    if (kind === 'shared-buffer') {
      const property = ts.isPropertyAccessExpression(node) ? node.name.text
        : ts.isStringLiteralLike(node.argumentExpression) ? node.argumentExpression.text : undefined
      if (property && ['byteLength', 'maxByteLength', 'resizable', 'growable', 'detached'].includes(property)) {
        return member(receiver, property)
      }
      if (ts.isElementAccessExpression(node)) {
        if (this.context.classes.wellKnownSymbol(node.argumentExpression) === 'toStringTag') {
          return member(receiver, 'Tag')
        }
      }
      return this.dynamicOperation('Read', [receiver, this.dynamicKey(node, scope)])
    }
    if (kind === 'data-view') {
      const key = ts.isPropertyAccessExpression(node) ? node.name.text
        : ts.isStringLiteralLike(node.argumentExpression) ? node.argumentExpression.text : undefined
      return key && ['buffer', 'byteOffset', 'byteLength'].includes(key) ? member(receiver, key)
        : this.dynamicOperation('Read', [receiver, this.dynamicKey(node, scope)])
    }
    if (kind === 'byte-array') {
      this.context.runtime.add('byteArray')
      if (ts.isElementAccessExpression(node) && this.context.values.kind(node.argumentExpression) === 'number') {
        return call(member(receiver, 'Read'), [this.context.expressions.lower(node.argumentExpression, scope)])
      }
      const key = ts.isPropertyAccessExpression(node) ? node.name.text
        : ts.isStringLiteralLike(node.argumentExpression) ? node.argumentExpression.text : undefined
      if (key === 'BYTES_PER_ELEMENT') return member(receiver, 'BytesPerElement')
      if (key && ['length', 'byteLength', 'byteOffset', 'buffer'].includes(key)) return member(receiver, key)
      return this.dynamicOperation('Read', [receiver, this.dynamicKey(node, scope)])
    }
    if (usesDynamicProperties(kind)) {
      return this.dynamicOperation('Read', [receiver, this.dynamicKey(node, scope)])
    }
    if (kind === 'error') {
      const property = ts.isPropertyAccessExpression(node) ? node.name : node.argumentExpression
      if ((ts.isPropertyAccessExpression(node) && ts.isIdentifier(property) || ts.isStringLiteralLike(property)) &&
          property.text === 'constructor') {
        this.context.runtime.add('errorIntrinsic')
        return call(name('ts_runtime_errorInstanceProperty'), [receiver, { kind: 'string', value: 'constructor' }])
      }
      const key = this.context.calls.errorMember(node)
      if (!key) return unsupported(node)
      return this.context.calls.errorOperation('errorProperty', [receiver, key])
    }
    if (kind === 'suppressed-error' && ts.isPropertyAccessExpression(node)) {
      const property = { error: 'Error', suppressed: 'Suppressed', message: 'Message' }[node.name.text]
      return property ? member(receiver, property) : unsupported(node.name)
    }
    if (kind === 'regexp') {
      const key = ts.isPropertyAccessExpression(node) ? node.name.text
        : ts.isStringLiteralLike(node.argumentExpression) ? node.argumentExpression.text : undefined
      const property = {
        source: 'Source', flags: 'Flags', lastIndex: 'LastIndex', global: 'Global',
        ignoreCase: 'IgnoreCase', multiline: 'Multiline', dotAll: 'DotAll', sticky: 'Sticky',
        unicode: 'Unicode', unicodeSets: 'UnicodeSets', hasIndices: 'HasIndices',
      }[key ?? '']
      return property ? member(receiver, property) : unsupported(node)
    }
    if (kind === 'enum') {
      const index = ts.isPropertyAccessExpression(node)
        ? this.context.records.recordKey(node.name) : this.context.runtimeCall('enumKey', [this.context.expressions.lower(node.argumentExpression, scope)])
      return this.context.runtimeCall('optionalField', [receiver, index])
    }
    if (kind === 'instance' && this.isArraySubclassSlot(node)) {
      if (this.isArrayLength(node)) return call(name('Float'), [member(receiver, 'Length')])
      if (ts.isElementAccessExpression(node)) {
        return this.context.runtimeCall('arrayGet', [receiver, this.context.expressions.lower(node.argumentExpression, scope)])
      }
    }
    if (kind === 'instance' || kind === 'constructor') {
      const property = ts.isPropertyAccessExpression(node) ? node.name : node.argumentExpression
      if (kind === 'constructor' && (ts.isIdentifier(property) && ts.isPropertyAccessExpression(node) ||
          ts.isStringLiteralLike(property)) && property.text === 'prototype') {
        return member(receiver, 'Prototype')
      }
      const key = this.context.classes.classBracketKey(node, scope)
      if (key) return call(name('ts_runtime_classRead'), [receiver, key])
      const target = this.context.classes.classAccess(node, receiver)
      return this.context.bindings.isMethod(property) ? this.readClassMethod(target) : target
    }
    if (kind === 'record') {
      if (this.context.values.builtInPrototype(node.expression) || this.isObjectPrototypeAccess(node) ||
          ts.isElementAccessExpression(node) && this.context.values.kind(node.argumentExpression) === 'symbol') {
        return this.dynamicOperation('Read', [receiver, this.dynamicKey(node, scope)])
      }
      const { target, optional } = this.context.records.recordField(node, receiver, scope)
      if (!optional) return target
      this.context.runtime.add('undefined')
      return this.context.runtimeCall('optionalField', [target.object, target.index])
    }
    if (kind === 'keyed-collection') {
      const property = ts.isPropertyAccessExpression(node) ? node.name.text
        : ts.isStringLiteralLike(node.argumentExpression) ? node.argumentExpression.text : undefined
      if (property === 'size') return member(receiver, 'Size')
      return unsupported(node)
    }
    if (kind === 'array') {
      if (this.isArrayLength(node)) return call(name('Float'), [member(receiver, 'Length')])
      if (ts.isElementAccessExpression(node)) {
        if (this.context.values.kind(node.argumentExpression) !== 'number') {
          return this.dynamicOperation('Read', [receiver, this.dynamicKey(node, scope)])
        }
        return this.context.runtimeCall('arrayGet', [receiver, this.context.expressions.lower(node.argumentExpression, scope)])
      }
      if (node.name.text === 'raw' && this.context.values.isTemplateStrings(node.expression)) return member(receiver, 'Raw')
      if (this.context.values.isRegExpMatch(node.expression)) {
        const property = { index: 'MatchIndex', input: 'Input', groups: 'Groups', indices: 'Indices' }[node.name.text]
        if (property) return member(receiver, property)
      }
      if (node.name.text === 'groups' && this.context.values.isRegExpIndices(node.expression)) return member(receiver, 'Groups')
      if (node.name.text === 'push' || Object.hasOwn(arrayMethods, node.name.text)) {
        return this.dynamicOperation('Read', [receiver, this.dynamicKey(node, scope)])
      }
    }
    if (kind === 'string' || kind === 'boxed-string') {
      if (ts.isPropertyAccessExpression(node)) {
        if (node.name.text !== 'length') return this.dynamicOperation('Read', [receiver, this.dynamicKey(node, scope)])
        if (kind === 'string') return call(name('Float'), [call(name('StrLen'), [receiver])])
        return this.stringOperation('stringGet', [receiver, { kind: 'string', value: 'length' }])
      }
      const index = node.argumentExpression
      if (this.context.values.kind(index) === 'number' ||
          ts.isStringLiteralLike(index) && (index.text === 'length' || /^(0|[1-9][0-9]*)$/.test(index.text))) {
        return this.stringOperation('stringGet', [receiver, this.context.expressions.lower(index, scope)])
      }
    }
    if (kind === 'string' || kind === 'boxed-string' || kind === 'array' && this.isObjectPrototypeAccess(node)) {
      return this.dynamicOperation('Read', [receiver, this.dynamicKey(node, scope)])
    }
    return unsupported(node)
  }

  private readClassMethod(target: MemberValue): Expression {
    this.context.runtime.add('runtimeClass')
    return call(name('ts_runtime_classRead'), [target.object, { kind: 'string', value: target.property }])
  }

  isObjectPrototypeAccess(node: ts.PropertyAccessExpression | ts.ElementAccessExpression): boolean {
    const key = ts.isPropertyAccessExpression(node) ? node.name.text
      : ts.isStringLiteralLike(node.argumentExpression) ? node.argumentExpression.text : undefined
    return key !== undefined && ['constructor', 'hasOwnProperty', 'isPrototypeOf', 'propertyIsEnumerable',
      'toLocaleString', 'toString', 'valueOf', '__proto__'].includes(key)
  }

  isRegExpLastIndex(node: ts.PropertyAccessExpression | ts.ElementAccessExpression): boolean {
    if (ts.isPropertyAccessExpression(node)) return node.name.text === 'lastIndex'
    return ts.isStringLiteralLike(node.argumentExpression) && node.argumentExpression.text === 'lastIndex'
  }

  isArrayLength(node: ts.PropertyAccessExpression | ts.ElementAccessExpression): boolean {
    if (ts.isPropertyAccessExpression(node)) return node.name.text === 'length'
    return ts.isStringLiteralLike(node.argumentExpression) && node.argumentExpression.text === 'length'
  }

  isArraySubclassSlot(node: ts.PropertyAccessExpression | ts.ElementAccessExpression): boolean {
    return (this.isArrayLength(node) || ts.isElementAccessExpression(node) &&
      this.context.values.kind(node.argumentExpression) === 'number') && this.context.values.isArraySubclass(node.expression)
  }

  dynamicOperation(operation: 'Read' | 'Write' | 'Has' | 'Invoke', args: readonly Expression[]): Expression {
    this.context.runtime.add('dynamicDispatch')
    return call(name('ts_runtime_dynamic' + operation), args)
  }

  dynamicKey(
    member: ts.PropertyAccessExpression | ts.ElementAccessExpression, scope: Scope,
  ): Expression {
    return ts.isPropertyAccessExpression(member) ? this.context.records.recordKey(member.name)
      : this.context.runtimeCall('propertyKey', [this.context.expressions.lower(member.argumentExpression, scope)])
  }

  callDynamicMember(
    member: ts.PropertyAccessExpression | ts.ElementAccessExpression, args: readonly Expression[],
    object: Expression, scope: Scope, use: (value: Expression) => Expression = (value) => value,
    optional = false,
  ): Expression {
    const receiver = this.context.bindings.allocate('member_receiver')
    const callback = this.dynamicOperation('Read', [name(receiver), this.dynamicKey(member, scope)])
    const invoke = (value: Expression) => use(this.dynamicOperation('Invoke', [value, name(receiver), ...args]))
    return {
      kind: 'sequence', first: { kind: 'assign-value', name: receiver, value: object },
      last: optional ? this.context.expressions.guard(callback, this.context.runtimeCall('undefined', []), invoke) : invoke(callback),
    }
  }

  stringOperation(operation: 'stringGet' | 'stringMethod', args: readonly Expression[]): Expression {
    this.context.runtime.add('stringOperations')
    return call(name('ts_runtime_' + operation), args)
  }

  arrayIndex(node: ts.ElementAccessExpression, scope: Scope): [Expression, Expression] {
    if (node.questionDotToken) return unsupported(node)
    if (!this.context.values.isArraySubclass(node.expression)) this.context.values.require(node.expression, 'array')
    this.context.values.require(node.argumentExpression, 'number')
    return [this.context.expressions.lower(node.expression, scope), this.context.expressions.lower(node.argumentExpression, scope)]
  }

  symbolProperty(node: ts.PropertyAccessExpression | ts.ElementAccessExpression): IndexedValue | undefined {
    const receiver = node.expression
    if (!ts.isIdentifier(receiver) || !this.context.bindings.isStandard(receiver, 'Symbol')) return
    const key = ts.isPropertyAccessExpression(node) ? node.name : node.argumentExpression
    if ((!ts.isPropertyAccessExpression(node) || !ts.isIdentifier(key)) && !ts.isStringLiteralLike(key)) return
    if (!this.context.bindings.isAddedProperty(receiver, key.text)) return
    return { kind: 'indexed', object: this.context.runtimeCall('symbolProperties', []), index: this.context.records.recordKey(key) }
  }
}
