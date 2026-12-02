import ts from 'typescript'
import { fail } from './diagnostic.js'

type Primitive = 'string' | 'number' | 'boolean' | 'bigint'
type ValueKind = Primitive | 'void' | 'callable' | 'array' | 'record' | 'union' | 'null' | 'undefined'
  | 'instance' | 'constructor' | 'enum' | 'opaque' | 'promise' | 'iterator' | 'async-iterator' | 'regexp'
  | 'suppressed-error' | 'symbol'

function classify(
  type: ts.Type, checker: ts.TypeChecker, isStandardFile: (file: ts.SourceFile) => boolean,
  active = new Set<ts.Type>(),
): ValueKind | undefined {
  const symbol = type.getSymbol()
  const symbolFlags = symbol?.flags ?? 0
  if (type.flags & ts.TypeFlags.StringLike) return 'string'
  if (type.flags & ts.TypeFlags.NumberLike) return 'number'
  if (type.flags & ts.TypeFlags.BigIntLike) return 'bigint'
  if (type.flags & ts.TypeFlags.BooleanLike) return 'boolean'
  if (type.flags & ts.TypeFlags.ESSymbolLike) return 'symbol'
  if (type.flags & ts.TypeFlags.Null) return 'null'
  if (type.flags & ts.TypeFlags.Undefined) return 'undefined'
  if (type.flags & ts.TypeFlags.Never) return 'undefined'
  if (type.flags & ts.TypeFlags.Void) return 'void'
  if (type.getCallSignatures().length > 0) return 'callable'
  if (type.getConstructSignatures().length > 0 && (symbolFlags & ts.SymbolFlags.Class)) return 'constructor'
  if (type.flags & ts.TypeFlags.TypeParameter) {
    const constraint = checker.getBaseConstraintOfType(type)
    if (constraint && constraint !== type) return classify(constraint, checker, isStandardFile, active)
    return 'opaque'
  }
  if (type.flags & (ts.TypeFlags.Unknown | ts.TypeFlags.NonPrimitive)) return 'opaque'
  if (type.aliasSymbol?.name === 'DecoratorMetadataObject' && type.aliasSymbol.declarations?.some((declaration) =>
    isStandardFile(declaration.getSourceFile()))) return 'record'
  if (checker.isArrayType(type) || checker.isTupleType(type)) {
    if (active.has(type)) return undefined
    const element = checker.getIndexTypeOfType(type, ts.IndexKind.Number)
    if (!element) return undefined
    if (element.flags & ts.TypeFlags.Never) return 'array'
    active.add(type)
    const kind = classify(element, checker, isStandardFile, active)
    active.delete(type)
    return kind && kind !== 'void' ? 'array' : undefined
  }
  if (type.isUnion()) {
    const kinds = new Set(type.types.map((part) => classify(part, checker, isStandardFile, active)))
    if (kinds.size === 1) return kinds.values().next().value
    if (!kinds.has(undefined) && !kinds.has('void')) return 'union'
  }
  if (type.flags & ts.TypeFlags.Object) {
    if (symbol?.declarations?.some((declaration) => isStandardFile(declaration.getSourceFile()))) {
      if (symbol.name === 'RegExp') return 'regexp'
      if (symbol.name === 'RegExpExecArray' || symbol.name === 'RegExpIndicesArray') return 'array'
      if (symbol.name === 'SuppressedError') return 'suppressed-error'
      if (symbol.name === 'PropertyDescriptor') return 'record'
      if (/^Class(?:Method|Getter|Setter|Accessor|Field)?DecoratorContext$/.test(symbol.name)) return 'record'
    }
    if (symbol?.name === 'TemplateStringsArray' && symbol.declarations?.some((declaration) =>
      isStandardFile(declaration.getSourceFile()))) return 'array'
    if (symbol?.name === 'Promise' && symbol.declarations?.some((declaration) => isStandardFile(declaration.getSourceFile()))) {
      return 'promise'
    }
    if (symbol && ['Generator', 'Iterator', 'IterableIterator'].includes(symbol.name) &&
        symbol.declarations?.some((declaration) => isStandardFile(declaration.getSourceFile()))) return 'iterator'
    if (symbol && ['AsyncGenerator', 'AsyncIterator', 'AsyncIterableIterator'].includes(symbol.name) &&
        symbol.declarations?.some((declaration) => isStandardFile(declaration.getSourceFile()))) return 'async-iterator'
    if (symbolFlags & ts.SymbolFlags.Class) return 'instance'
    if (symbolFlags & ts.SymbolFlags.RegularEnum) return 'enum'
    if (!checker.isTupleType(type) && !type.getConstructSignatures().length) {
      if (active.has(type)) return undefined
      active.add(type)
      const indexers = checker.getIndexInfosOfType(type).every(({ keyType, type: value }) =>
        !!(keyType.flags & (ts.TypeFlags.String | ts.TypeFlags.Number | ts.TypeFlags.ESSymbol)) &&
        classify(value, checker, isStandardFile, active) !== undefined)
      const fields = type.getProperties().every((field) => {
        const kind = classify(checker.getTypeOfSymbol(field), checker, isStandardFile, active)
        return kind && kind !== 'void'
      })
      active.delete(type)
      if (fields && indexers) return 'record'
    }
  }
  return undefined
}

export class Values {
  constructor(
    private readonly checker: ts.TypeChecker,
    private readonly isStandardFile: (file: ts.SourceFile) => boolean,
  ) {}

  canConstruct(node: ts.Expression): boolean {
    return classify(this.checker.getTypeAtLocation(node), this.checker, this.isStandardFile) === 'constructor'
  }

  isIterable(node: ts.Expression, asynchronous = false): boolean {
    const supportsProtocol = (type: ts.Type): boolean => type.isUnion()
      ? type.types.every(supportsProtocol)
      : type.getProperties().some(({ escapedName }) => {
        const key = String(escapedName)
        return key.startsWith('__@iterator@') || asynchronous && key.startsWith('__@asyncIterator@')
      })
    return supportsProtocol(this.checker.getTypeAtLocation(node))
  }

  kind(node: ts.Node, omitNullish = false): ValueKind {
    const declared = this.typeAt(node)
    if (this.builtInPrototype(node)) return 'record'
    if ((declared.flags & ts.TypeFlags.Any) && ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        ['create', 'getPrototypeOf', 'setPrototypeOf'].includes(node.expression.name.text) &&
        this.checker.getSymbolAtLocation(node.expression.name)?.declarations?.some((declaration) =>
          this.isStandardFile(declaration.getSourceFile()) && ts.isInterfaceDeclaration(declaration.parent) &&
          declaration.parent.name.text === 'ObjectConstructor')) return 'opaque'
    if (declared.flags & ts.TypeFlags.Any && ts.isPropertyAccessExpression(node) &&
        (node.name.text === 'error' || node.name.text === 'suppressed') &&
        this.kind(node.expression, omitNullish) === 'suppressed-error') return 'opaque'
    if (declared.flags & ts.TypeFlags.Any && ts.isPropertyAccessExpression(node) && node.name.text === 'value' &&
        this.isStandardType(node.expression, 'PropertyDescriptor')) return 'opaque'
    const type = omitNullish ? this.checker.getNonNullableType(declared) : declared
    const kind = classify(type, this.checker, this.isStandardFile)
    if (kind) return kind
    return fail(node, `Unsupported runtime type ${this.checker.typeToString(type)}.`, 'AHK1003')
  }

  builtInPrototype(node: ts.Node): string | undefined {
    if (!ts.isPropertyAccessExpression(node) && !ts.isElementAccessExpression(node)) return
    const property = ts.isPropertyAccessExpression(node) ? node.name : node.argumentExpression
    if ((!ts.isIdentifier(property) || !ts.isPropertyAccessExpression(node)) && !ts.isStringLiteralLike(property)) return
    const receiver = node.expression
    if (property.text !== 'prototype' || !ts.isIdentifier(receiver) ||
        !['Object', 'Number', 'Boolean', 'String', 'BigInt', 'Symbol', 'Array', 'Function', 'RegExp', 'Promise']
          .includes(receiver.text)) return
    if (this.checker.getSymbolAtLocation(receiver)?.declarations?.some((declaration) =>
      this.isStandardFile(declaration.getSourceFile()))) return receiver.text
  }

  private typeAt(node: ts.Node): ts.Type {
    const type = this.checker.getTypeAtLocation(node)
    if (!ts.isYieldExpression(node) || !(type.flags & ts.TypeFlags.Any)) return type
    // A computed method name runs in the enclosing generator, outside the method body.
    for (let child: ts.Node = node; child.parent; child = child.parent) {
      const parent = child.parent
      if (!ts.isFunctionLike(parent)) continue
      if ('name' in parent && parent.name === child && ts.isComputedPropertyName(child)) continue
      if (!('asteriskToken' in parent) || !parent.asteriskToken) return type
      const signature = this.checker.getSignatureFromDeclaration(parent)
      const result = signature && this.checker.getReturnTypeOfSignature(signature)
      const symbol = result?.getSymbol()
      if (!result || !symbol || (symbol.name !== 'Generator' && symbol.name !== 'AsyncGenerator') ||
          !symbol.declarations?.some((declaration) => this.isStandardFile(declaration.getSourceFile()))) return type
      return this.checker.getTypeArguments(result as ts.TypeReference)[2] ?? type
    }
    return type
  }

  require(node: ts.Node, expected: ValueKind): void {
    if (this.kind(node) !== expected) fail(node, `Expected a ${expected} value.`, 'AHK1003')
  }

  requireValue(node: ts.Node): void {
    if (this.kind(node) === 'void') fail(node, 'A void expression cannot supply a value.', 'AHK1003')
  }

  requirePrimitive(node: ts.Node): void {
    const type = this.checker.getTypeAtLocation(node)
    const parts = type.isUnion() ? type.types : [type]
    if (parts.some((part) => !['string', 'number', 'boolean', 'bigint', 'null', 'undefined']
      .includes(classify(part, this.checker, this.isStandardFile) ?? ''))) fail(node, 'Expected a primitive string substitution.', 'AHK1003')
  }

  returnsVoid(node: ts.SignatureDeclaration): boolean {
    const signature = this.checker.getSignatureFromDeclaration(node)
    return !!signature && !!(signature.getReturnType().flags & (ts.TypeFlags.Void | ts.TypeFlags.Undefined))
  }

  admitsUndefined(node: ts.Node): boolean {
    const type = this.checker.getTypeAtLocation(node)
    return (type.isUnion() ? type.types : [type]).some((part) => part.flags & ts.TypeFlags.Undefined)
  }

  isTemplateStrings(node: ts.Node): boolean {
    const symbol = this.checker.getTypeAtLocation(node).getSymbol()
    return symbol?.name === 'TemplateStringsArray' && (symbol.declarations?.some((declaration) =>
      this.isStandardFile(declaration.getSourceFile())) ?? false)
  }

  isRegExpMatch(node: ts.Node): boolean {
    return this.isStandardType(node, 'RegExpExecArray')
  }

  isRegExpIndices(node: ts.Node): boolean {
    return this.isStandardType(node, 'RegExpIndicesArray')
  }

  private isStandardType(node: ts.Node, name: string): boolean {
    const symbol = this.checker.getNonNullableType(this.checker.getTypeAtLocation(node)).getSymbol()
    return symbol?.name === name && (symbol.declarations?.some((declaration) =>
      this.isStandardFile(declaration.getSourceFile())) ?? false)
  }

  requireBooleanCallback(node: ts.Expression): void {
    const signatures = this.checker.getTypeAtLocation(node).getCallSignatures()
    if (!signatures.length || signatures.some((signature) =>
      classify(signature.getReturnType(), this.checker, this.isStandardFile) !== 'boolean')) {
      fail(node, 'Array filter requires a callback returning boolean.', 'AHK1003')
    }
  }

  optionalRecordField(receiver: ts.Expression, key: string, node: ts.Node): boolean {
    const type = this.checker.getNonNullableType(this.checker.getTypeAtLocation(receiver))
    const field = type.getProperties().find((property) => property.name === key)
    if (!field) {
      if (this.checker.getIndexTypeOfType(type, ts.IndexKind.String)) return true
      return fail(node, 'Record access requires a declared data field.', 'AHK1003')
    }
    return !!(field.flags & ts.SymbolFlags.Optional)
  }
}
