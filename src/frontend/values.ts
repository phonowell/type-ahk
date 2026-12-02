import ts from 'typescript'
import { fail } from './diagnostic.js'

type Primitive = 'string' | 'number' | 'boolean'
type ValueKind = Primitive | 'void' | 'callable'

function classify(type: ts.Type): ValueKind | undefined {
  if (type.flags & ts.TypeFlags.StringLike) return 'string'
  if (type.flags & ts.TypeFlags.NumberLike) return 'number'
  if (type.flags & ts.TypeFlags.BooleanLike) return 'boolean'
  if (type.flags & ts.TypeFlags.Void) return 'void'
  if (type.getCallSignatures().length > 0) return 'callable'
  if (type.isUnion()) {
    const kinds = new Set(type.types.map(classify))
    if (kinds.size === 1) return kinds.values().next().value
  }
  return undefined
}

export class Values {
  constructor(private readonly checker: ts.TypeChecker) {}

  kind(node: ts.Node): ValueKind {
    const type = this.checker.getTypeAtLocation(node)
    const kind = classify(type)
    if (kind) return kind
    return fail(node, `Unsupported runtime type ${this.checker.typeToString(type)}.`, 'AHK1003')
  }

  require(node: ts.Node, expected: ValueKind): void {
    if (this.kind(node) !== expected) fail(node, `Expected a ${expected} value.`, 'AHK1003')
  }

  requireValue(node: ts.Node): void {
    if (this.kind(node) === 'void') fail(node, 'A void expression cannot supply a value.', 'AHK1003')
  }
}
