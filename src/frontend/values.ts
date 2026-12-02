import ts from 'typescript'
import { fail } from './diagnostic.js'

type Primitive = 'string' | 'number' | 'boolean'
type ValueKind = Primitive | 'void' | 'callable' | 'array' | 'record'

function classify(type: ts.Type, checker: ts.TypeChecker, active = new Set<ts.Type>()): ValueKind | undefined {
  if (type.flags & ts.TypeFlags.StringLike) return 'string'
  if (type.flags & ts.TypeFlags.NumberLike) return 'number'
  if (type.flags & ts.TypeFlags.BooleanLike) return 'boolean'
  if (type.flags & ts.TypeFlags.Void) return 'void'
  if (type.getCallSignatures().length > 0) return 'callable'
  if (checker.isArrayType(type)) {
    if (active.has(type)) return undefined
    const element = checker.getIndexTypeOfType(type, ts.IndexKind.Number)
    if (!element) return undefined
    if (element.flags & ts.TypeFlags.Never) return 'array'
    active.add(type)
    const kind = classify(element, checker, active)
    active.delete(type)
    return kind && kind !== 'void' ? 'array' : undefined
  }
  if (type.isUnion()) {
    const kinds = new Set(type.types.map((part) => classify(part, checker, active)))
    if (kinds.size === 1) return kinds.values().next().value
  }
  if (type.flags & ts.TypeFlags.Object) {
    const symbolFlags = type.getSymbol()?.flags ?? 0
    if (!checker.isTupleType(type) && !type.getConstructSignatures().length && !checker.getIndexInfosOfType(type).length &&
        !(symbolFlags & ts.SymbolFlags.Class)) {
      if (active.has(type)) return undefined
      active.add(type)
      const fields = type.getProperties().every((field) => {
        if (field.flags & (ts.SymbolFlags.Optional | ts.SymbolFlags.Method | ts.SymbolFlags.Accessor)) return false
        if (field.name === '__proto__') return false
        const kind = classify(checker.getTypeOfSymbol(field), checker, active)
        return kind && kind !== 'void' && kind !== 'callable'
      })
      active.delete(type)
      if (fields) return 'record'
    }
  }
  return undefined
}

export class Values {
  constructor(private readonly checker: ts.TypeChecker) {}

  kind(node: ts.Node): ValueKind {
    const type = this.checker.getTypeAtLocation(node)
    const kind = classify(type, this.checker)
    if (kind) return kind
    return fail(node, `Unsupported runtime type ${this.checker.typeToString(type)}.`, 'AHK1003')
  }

  require(node: ts.Node, expected: ValueKind): void {
    if (this.kind(node) !== expected) fail(node, `Expected a ${expected} value.`, 'AHK1003')
  }

  requireValue(node: ts.Node): void {
    if (this.kind(node) === 'void') fail(node, 'A void expression cannot supply a value.', 'AHK1003')
  }

  requireBooleanCallback(node: ts.Expression): void {
    const signatures = this.checker.getTypeAtLocation(node).getCallSignatures()
    if (!signatures.length || signatures.some((signature) =>
      classify(signature.getReturnType(), this.checker) !== 'boolean')) {
      fail(node, 'Array filter requires a callback returning boolean.', 'AHK1003')
    }
  }

  requireRecordField(receiver: ts.Expression, key: string, node: ts.Node): void {
    this.require(receiver, 'record')
    const type = this.checker.getTypeAtLocation(receiver)
    if (!type.getProperties().some((property) => property.name === key)) {
      fail(node, 'Record access requires a declared data field.', 'AHK1003')
    }
  }
}
