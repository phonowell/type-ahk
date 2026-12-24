import ts from 'typescript'
import { fail } from './diagnostic.js'
import { typedArrays } from '../typed-arrays.js'
import { binaryStorageConstructors } from '../binary-storage.js'
import { keyedConstructors } from '../keyed-collections.js'
import { intlConstructors } from '../intl-intrinsics.js'

type Primitive = 'string' | 'number' | 'boolean' | 'bigint'
type ValueKind = Primitive | 'callable' | 'array' | 'record' | 'union' | 'null' | 'undefined'
  | 'instance' | 'constructor' | 'enum' | 'opaque' | 'promise' | 'iterator' | 'async-iterator' | 'regexp' | 'byte-array' | 'data-view'
  | 'symbol' | 'keyed-collection' | 'error' | 'boxed-string' | 'shared-buffer' | 'date'

function isBinaryConstructor(type: ts.Type, isStandardFile: (file: ts.SourceFile) => boolean): boolean {
  const symbol = type.getSymbol()
  const suffix = 'Constructor'
  const name = symbol?.name.endsWith(suffix) ? symbol.name.slice(0, -suffix.length) : ''
  return (Object.hasOwn(typedArrays, name) || binaryStorageConstructors.has(name)) &&
    !!symbol?.declarations?.some(declaration => isStandardFile(declaration.getSourceFile()))
}

function classify(
  type: ts.Type, checker: ts.TypeChecker, isStandardFile: (file: ts.SourceFile) => boolean,
): ValueKind | undefined {
  if (type.flags & ts.TypeFlags.StringLike) return 'string'
  if (type.flags & ts.TypeFlags.NumberLike) return 'number'
  if (type.flags & ts.TypeFlags.BigIntLike) return 'bigint'
  if (type.flags & ts.TypeFlags.BooleanLike) return 'boolean'
  if (type.flags & ts.TypeFlags.ESSymbolLike) return 'symbol'
  if (type.flags & ts.TypeFlags.Null) return 'null'
  if (type.flags & ts.TypeFlags.Undefined) return 'undefined'
  if (type.flags & ts.TypeFlags.Never) return 'undefined'
  if (type.flags & ts.TypeFlags.Void) return 'opaque'
  if (type.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown | ts.TypeFlags.NonPrimitive)) return 'opaque'
  const symbol = type.getSymbol()
  const symbolFlags = symbol?.flags ?? 0
  if (symbol && (symbol.name === 'Intl' || Object.hasOwn(intlConstructors, symbol.name) ||
      symbol.name.endsWith('Constructor') && Object.hasOwn(intlConstructors, symbol.name.slice(0, -'Constructor'.length))) &&
      symbol.declarations?.some(declaration => isStandardFile(declaration.getSourceFile()))) return 'opaque'
  if (isBinaryConstructor(type, isStandardFile) || symbol &&
      (symbol.name === 'Function' || symbol.name === 'FunctionConstructor' ||
        symbol.name === 'PromiseConstructor' || symbol.name === 'ProxyConstructor' || symbol.name === 'WeakRefConstructor' ||
        symbol.name === 'FinalizationRegistryConstructor' || symbol.name.endsWith('Constructor') &&
        keyedConstructors.has(symbol.name.slice(0, -'Constructor'.length))) &&
      symbol.declarations?.some(declaration => isStandardFile(declaration.getSourceFile()))) return 'callable'
  if (type.getCallSignatures().length > 0) return 'callable'
  const constructors = type.getConstructSignatures()
  if (constructors.length) {
    const instance = constructors[0]!.getReturnType().getSymbol()
    return instance && Object.hasOwn(intlConstructors, instance.name) &&
      instance.declarations?.some(declaration => isStandardFile(declaration.getSourceFile())) ? 'opaque' : 'constructor'
  }
  if (type.flags & (ts.TypeFlags.TypeParameter | ts.TypeFlags.IndexedAccess | ts.TypeFlags.Index |
      ts.TypeFlags.Conditional | ts.TypeFlags.Substitution)) {
    const constraint = checker.getBaseConstraintOfType(type)
    if (constraint && constraint !== type) return classify(constraint, checker, isStandardFile)
    return 'opaque'
  }
  if (type.aliasSymbol?.name === 'DecoratorMetadataObject' && type.aliasSymbol.declarations?.some((declaration) =>
    isStandardFile(declaration.getSourceFile()))) return 'record'
  if (checker.isArrayType(type) || checker.isTupleType(type)) return 'array'
  if (type.flags & ts.TypeFlags.Object && (type as ts.ObjectType).objectFlags & ts.ObjectFlags.Mapped &&
      checker.isArrayLikeType(type)) return 'array'
  if (type.isUnion()) {
    const kinds = new Set(type.types.map((part) => classify(part, checker, isStandardFile)))
    if (kinds.size === 1) return kinds.values().next().value
    if (!kinds.has(undefined)) return 'union'
  }
  if (type.isIntersection()) {
    const kinds = new Set(type.types.map((part) => classify(part, checker, isStandardFile)))
    kinds.delete('opaque')
    if (kinds.size === 0) return 'opaque'
    if (kinds.size === 1) return kinds.values().next().value
    if (kinds.size === 2 && kinds.has('record') &&
        type.types.some(part => part.flags & (ts.TypeFlags.StringLike | ts.TypeFlags.NumberLike |
          ts.TypeFlags.BooleanLike | ts.TypeFlags.BigIntLike | ts.TypeFlags.ESSymbolLike))) return 'opaque'
    if (kinds.size === 2 && kinds.has('record')) {
      if (kinds.has('array')) return 'array'
      if (kinds.has('instance')) return 'instance'
      if (kinds.has('shared-buffer')) return 'shared-buffer'
    }
  }
  if (type.flags & ts.TypeFlags.Object) {
    if (symbol?.declarations?.some((declaration) => isStandardFile(declaration.getSourceFile()))) {
      if (symbol.name === 'Object' || symbol.name === 'Number' || symbol.name === 'Boolean') return 'opaque'
      if (symbol.name === 'RegExp') return 'regexp'
      if (symbol.name === 'String') return 'boxed-string'
      if (symbol.name === 'SharedArrayBuffer' || symbol.name === 'ArrayBuffer') return 'shared-buffer'
      if (Object.hasOwn(typedArrays, symbol.name)) return 'byte-array'
      if (symbol.name === 'DataView') return 'data-view'
      if (symbol.name === 'Date') return 'date'
      if (keyedConstructors.has(symbol.name) ||
          symbol.name === 'ReadonlyMap' || symbol.name === 'ReadonlySet') return 'keyed-collection'
      if (['RegExpExecArray', 'RegExpMatchArray', 'RegExpIndicesArray'].includes(symbol.name)) return 'array'
      if (symbol.name === 'SuppressedError') return 'error'
      if (['AggregateError', 'Error', 'TypeError', 'RangeError', 'ReferenceError', 'SyntaxError', 'EvalError', 'URIError'].includes(symbol.name)) {
        return 'error'
      }
      if (symbol.name === 'PropertyDescriptor') return 'record'
      if (symbol.name === 'IArguments') return 'opaque'
      if (/^Class(?:Method|Getter|Setter|Accessor|Field)?DecoratorContext$/.test(symbol.name)) return 'record'
    }
    if (symbol?.name === 'TemplateStringsArray' && symbol.declarations?.some((declaration) =>
      isStandardFile(declaration.getSourceFile()))) return 'array'
    if (symbol?.name === 'Promise' && symbol.declarations?.some((declaration) => isStandardFile(declaration.getSourceFile()))) {
      return 'promise'
    }
    if (symbol && ['Generator', 'Iterator', 'IterableIterator', 'ArrayIterator', 'IteratorObject', 'MapIterator',
      'SetIterator', 'StringIterator', 'RegExpStringIterator'].includes(symbol.name) &&
        symbol.declarations?.some((declaration) => isStandardFile(declaration.getSourceFile()))) return 'iterator'
    if (symbol && ['AsyncGenerator', 'AsyncIterator', 'AsyncIterableIterator'].includes(symbol.name) &&
        symbol.declarations?.some((declaration) => isStandardFile(declaration.getSourceFile()))) return 'async-iterator'
    if (symbolFlags & ts.SymbolFlags.Class) return 'instance'
    if (symbolFlags & ts.SymbolFlags.RegularEnum) return 'enum'
    // The runtime representation of a record does not depend on the types of its fields.
    if (!type.getConstructSignatures().length) return 'record'
  }
  return undefined
}

export class Values {
  constructor(
    private readonly checker: ts.TypeChecker,
    private readonly isStandardFile: (file: ts.SourceFile) => boolean,
  ) {}

  isArraySubclass(node: ts.Expression): boolean {
    const inheritsArray = (type: ts.Type): boolean => {
      if (this.checker.isArrayType(type)) return true
      if (!((type.getSymbol()?.flags ?? 0) & ts.SymbolFlags.Class)) return false
      return this.checker.getBaseTypes(type as ts.InterfaceType).some(inheritsArray)
    }
    const type = this.checker.getNonNullableType(this.checker.getTypeAtLocation(node))
    return !this.checker.isArrayType(type) && inheritsArray(type)
  }

  isNever(node: ts.Node): boolean {
    return !!(this.typeAt(node).flags & ts.TypeFlags.Never)
  }

  private proxyConstruction(node: ts.Node): boolean {
    if (ts.isIdentifier(node)) {
      const declaration = this.checker.getSymbolAtLocation(node)?.valueDeclaration
      if (!declaration || !ts.isVariableDeclaration(declaration) || !declaration.initializer) return false
      node = declaration.initializer
    }
    while (ts.isParenthesizedExpression(node) || ts.isAsExpression(node)) node = node.expression
    if (!ts.isNewExpression(node)) return false
    const constructor = this.checker.getTypeAtLocation(node.expression).getSymbol()
    return constructor?.name === 'ProxyConstructor' &&
      !!constructor.declarations?.some(declaration => this.isStandardFile(declaration.getSourceFile()))
  }

  scalarHostResult(node: ts.Node): boolean {
    return !!(this.typeAt(node).flags & ts.TypeFlags.Void) ||
      ['number', 'string', 'boolean', 'undefined'].includes(this.kind(node))
  }

  kind(node: ts.Node, omitNullish = false): ValueKind {
    const declared = this.typeAt(node)
    if (this.builtInPrototype(node)) return 'record'
    if ((ts.isPropertyAccessExpression(node) && node.name.text === 'prototype' ||
         ts.isElementAccessExpression(node) && ts.isStringLiteralLike(node.argumentExpression) && node.argumentExpression.text === 'prototype') &&
        isBinaryConstructor(this.typeAt(node.expression), this.isStandardFile)) return 'opaque'
    const type = omitNullish ? this.checker.getNonNullableType(declared) : declared
    const kind = classify(type, this.checker, this.isStandardFile)
    if ((kind === 'array' || kind === 'byte-array' || kind === 'instance' || kind === 'boxed-string') &&
        this.proxyConstruction(node)) return 'opaque'
    if (kind) return kind
    return fail(node, `Unsupported runtime type ${this.checker.typeToString(type)}.`, 'AHK1003')
  }

  builtInPrototype(node: ts.Node): string | undefined {
    if (!ts.isPropertyAccessExpression(node) && !ts.isElementAccessExpression(node)) return
    const property = ts.isPropertyAccessExpression(node) ? node.name : node.argumentExpression
    if ((!ts.isIdentifier(property) || !ts.isPropertyAccessExpression(node)) && !ts.isStringLiteralLike(property)) return
    const receiver = node.expression
    if (property.text !== 'prototype' || !ts.isIdentifier(receiver) ||
        !(['Object', 'Number', 'Boolean', 'String', 'BigInt', 'Symbol', 'Array', 'Function', 'RegExp', 'Promise', 'Date']
          .includes(receiver.text) || keyedConstructors.has(receiver.text) || Object.hasOwn(typedArrays, receiver.text) ||
          binaryStorageConstructors.has(receiver.text))) return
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
    return this.isStandardType(node, 'RegExpExecArray') || this.isStandardType(node, 'RegExpMatchArray')
  }

  private isStandardType(node: ts.Node, name: string): boolean {
    const symbol = this.checker.getNonNullableType(this.checker.getTypeAtLocation(node)).getSymbol()
    return symbol?.name === name && (symbol.declarations?.some((declaration) =>
      this.isStandardFile(declaration.getSourceFile())) ?? false)
  }

  optionalRecordField(receiver: ts.Expression, key: string, node: ts.Node): boolean {
    const type = this.checker.getNonNullableType(this.checker.getTypeAtLocation(receiver))
    const field = type.getProperties().find((property) => property.name === key)
    if (!field) {
      if (type.getSymbol()?.declarations?.some(ts.isSourceFile)) return true
      if (key === 'hasOwnProperty' && type.getProperty(key)) return true
      if (this.checker.getIndexTypeOfType(type, ts.IndexKind.String)) return true
      if (String(Number(key)) === key && this.checker.getIndexTypeOfType(type, ts.IndexKind.Number)) return true
      const source = node.getSourceFile() as ts.SourceFile & { checkJsDirective?: { enabled: boolean } }
      if (source.checkJsDirective?.enabled === false) return true
      return fail(node, 'Record access requires a declared data field.', 'AHK1003')
    }
    return !!(field.flags & ts.SymbolFlags.Optional)
  }
}

export function usesDynamicDispatch(kind: ReturnType<Values['kind']>): boolean {
  return kind === 'opaque' || kind === 'union'
}

export function usesDynamicProperties(kind: ReturnType<Values['kind']>): boolean {
  return usesDynamicDispatch(kind) || kind === 'callable' || kind === 'date' || kind === 'promise' ||
    kind === 'shared-buffer' || kind === 'keyed-collection' || kind === 'regexp'
}
