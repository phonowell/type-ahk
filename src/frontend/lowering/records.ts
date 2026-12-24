import ts from 'typescript'
import { findInElementScope } from './classes.js'
import { call, member, name } from '../../ahk.js'
import type { Expression, IndexedValue } from '../../ahk.js'
import { rejectDecorators } from '../classes.js'
import { fail, unsupported } from '../diagnostic.js'
import type { Scope, LoweringContext } from './context.js'
import { functionLength, isAnonymousFunctionDefinition } from './function-syntax.js'

export class RecordLowering {
  constructor(private readonly context: Pick<LoweringContext,
    'bindings' | 'expressions' | 'functions' | 'runtime' | 'runtimeCall' |
    'values'
  >) {}

  record(node: ts.ObjectLiteralExpression, scope: Scope): Expression {
    if (node.properties.some((property) => ts.isMethodDeclaration(property) || ts.isAccessor(property) ||
        !!this.literalPrototype(property) || ts.isPropertyAssignment(property) && ts.isComputedPropertyName(property.name) &&
        isAnonymousFunctionDefinition(property.initializer))) {
      return this.buildRecord(node, scope)
    }
    if (node.properties.some((property) => ts.isSpreadAssignment(property) ||
        property.name && ts.isComputedPropertyName(property.name))) {
      const parts = node.properties.map((property): Expression => {
        if (ts.isSpreadAssignment(property)) {
          return call(name('ts_runtime_recordSnapshot'), [this.recordSpreadSource(property.expression, scope)])
        }
        if (!ts.isPropertyAssignment(property) && !ts.isShorthandPropertyAssignment(property)) return unsupported(property)
        const value = ts.isPropertyAssignment(property) ? property.initializer : property.name
        return call(name('ts_runtime_RecordMap'), [this.propertyKey(property.name, scope), this.context.expressions.lower(value, scope)])
      })
      return this.context.runtimeCall('recordSpread', parts)
    }
    const fields = node.properties.map((property) => {
      if (!ts.isPropertyAssignment(property) && !ts.isShorthandPropertyAssignment(property)) {
        return unsupported(property)
      }
      const key = this.recordKey(property.name)
      const value = ts.isPropertyAssignment(property) ? property.initializer : property.name
      return { key: key.value, value: this.context.expressions.lower(value, scope) }
    })
    return { kind: 'record', fields }
  }

  private literalPrototype(property: ts.ObjectLiteralElementLike): ts.Expression | undefined {
    if (ts.isPropertyAssignment(property) &&
        (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)) && property.name.text === '__proto__') {
      return property.initializer
    }
  }

  private recordSpreadSource(node: ts.Expression, scope: Scope): Expression {
    const kind = this.context.values.kind(node)
    if (!['record', 'union', 'opaque', 'array', 'callable', 'instance', 'constructor', 'string', 'number', 'boolean',
      'bigint', 'symbol', 'null', 'undefined'].includes(kind)) return unsupported(node)
    return this.context.expressions.lower(node, scope)
  }

  private buildRecord(node: ts.ObjectLiteralExpression, scope: Scope): Expression {
    this.context.runtime.add('recordMap')
    const record = this.context.bindings.allocate('record')
    const receiver = name(record)
    const steps: Expression[] = [{ kind: 'assign-value', name: record, value: call(name('ts_runtime_RecordMap'), []) }]
    for (const property of node.properties) {
      const prototype = this.literalPrototype(property)
      if (prototype) {
        this.context.runtime.add('objectPrototype')
        steps.push(call(name('ts_runtime_literalPrototype'), [receiver, this.context.expressions.lower(prototype, scope)]))
        continue
      }
      if (ts.isSpreadAssignment(property)) {
        steps.push(this.context.runtimeCall('recordSpreadInto', [receiver, this.recordSpreadSource(property.expression, scope)]))
        continue
      }
      let key = this.propertyKey(property.name, scope)
      const namesValue = ts.isPropertyAssignment(property) && isAnonymousFunctionDefinition(property.initializer)
      if (key.kind !== 'string' && (namesValue || ts.isMethodDeclaration(property) || ts.isAccessor(property))) {
        const cached = this.context.bindings.allocate('property_key')
        steps.push({ kind: 'assign-value', name: cached, value: key })
        key = name(cached)
      }
      if (ts.isMethodDeclaration(property) || ts.isAccessor(property)) {
        if (!property.body) return unsupported(property)
        rejectDecorators(property)
        const thisValue = this.context.bindings.allocate('receiver')
        const callback = this.context.bindings.allocate('object_method')
        const usesSuper = findInElementScope(property, child => child.kind === ts.SyntaxKind.SuperKeyword)
        const home = usesSuper ? this.context.bindings.allocate('home') : undefined
        const methodBody = this.context.functions.lower(callback, property, property.body, {
          receiver: name(thisValue), receiverParameter: thisValue, ...(home && { objectHome: name(home) }),
        })
        // Bind the literal instance, not the temporary reused by the next loop iteration.
        scope.callbacks.push(home ? { ...methodBody, parameters: [{ name: home }, ...methodBody.parameters] } : methodBody)
        const implementation = home ? call(member(name(callback), 'Bind'), [receiver]) : name(callback)
        if (ts.isMethodDeclaration(property)) {
          this.context.runtime.add('recordCall')
          const method = call(name('ts_runtime_RecordMethod'), [implementation])
          steps.push(call(member(receiver, 'SetData'), [key, this.context.functions.withFunctionSource(method, property, key)]))
        } else {
          const kind = ts.isGetAccessorDeclaration(property) ? 'get' : 'set'
          const label = call(name('ts_runtime_functionDisplayName'), [key, { kind: 'string', value: kind + ' ' }])
          const callbackValue = this.context.runtimeCall('functionArity', [implementation, { kind: 'number', value: functionLength(property) }, label])
          steps.push(call(name('ts_runtime_RecordData_SetAccessor'), [receiver, key, { kind: 'string', value: kind }, callbackValue]))
        }
      } else if (ts.isPropertyAssignment(property) || ts.isShorthandPropertyAssignment(property)) {
        const value = ts.isPropertyAssignment(property) ? property.initializer : property.name
        steps.push(call(member(receiver, 'SetData'), [key, this.context.expressions.lower(value, scope, namesValue ? key : undefined)]))
      } else return unsupported(property)
    }
    return steps.reduceRight<Expression>((last, first) => ({ kind: 'sequence', first, last }), receiver)
  }

  recordField(
    node: ts.PropertyAccessExpression | ts.ElementAccessExpression, receiver: Expression, scope: Scope,
  ): { target: IndexedValue; optional: boolean } {
    const field = ts.isPropertyAccessExpression(node) ? node.name : node.argumentExpression
    const literal = ts.isPropertyAccessExpression(node) || ts.isStringLiteral(field) || ts.isNumericLiteral(field)
    const key = literal ? this.recordKey(field) : this.dataKey(field as ts.Expression, scope)
    const optional = key.kind !== 'string' || this.context.values.optionalRecordField(node.expression, key.value, field)
    return { target: { kind: 'indexed', object: receiver, index: key }, optional }
  }

  recordKey(node: ts.Node): { kind: 'string'; value: string } {
    if (ts.isBigIntLiteral(node)) return { kind: 'string', value: BigInt(node.text.slice(0, -1)).toString() }
    if (!ts.isIdentifier(node) && !ts.isStringLiteral(node) && !ts.isNumericLiteral(node)) return unsupported(node)
    if (/\p{Surrogate}/u.test(node.text)) {
      return fail(node, 'This name cannot be used as a record field.')
    }
    return { kind: 'string', value: node.text }
  }

  propertyKey(node: ts.PropertyName, scope: Scope): Expression {
    return ts.isComputedPropertyName(node) ? this.dataKey(node.expression, scope) : this.recordKey(node)
  }

  dataKey(node: ts.Expression, scope: Scope): Expression {
    const kind = this.context.values.kind(node)
    if (kind === 'number' || kind === 'string') return this.context.expressions.toString(node, scope)
    return this.context.runtimeCall('propertyKey', [this.context.expressions.lower(node, scope)])
  }
}
