import ts from 'typescript'
import { fail } from './diagnostic.js'
import { canonicalPath } from './files.js'
import { nativeDeclarations } from './program.js'

const nativeFunctions = {
  ExitApp: [0],
  FileAppend: [],
  Hotkey: [],
  MsgBox: [],
  SetTimer: [1],
} as const

type NativeFunction = keyof typeof nativeFunctions

export function resolvedSymbol(checker: ts.TypeChecker, node: ts.Identifier): ts.Symbol {
  const symbol = ts.isShorthandPropertyAssignment(node.parent) && node.parent.name === node
    ? checker.getShorthandAssignmentValueSymbol(node.parent)
    : checker.getSymbolAtLocation(node)
  if (!symbol) return fail(node, `Unresolved value ${node.text}.`)
  return symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
}

export class Bindings {
  private readonly allocated = new Set<string>()
  private readonly names = new Map<ts.Symbol, string>()

  constructor(
    private readonly checker: ts.TypeChecker,
    private readonly libraryFunctions: ReadonlyMap<ts.Symbol, string>,
  ) {}

  symbol(node: ts.Identifier): ts.Symbol {
    return resolvedSymbol(this.checker, node)
  }

  libraryFunction(node: ts.Identifier): string | undefined {
    return this.libraryFunctions.get(this.symbol(node))
  }

  native(node: ts.Identifier): NativeFunction | undefined {
    const symbol = this.symbol(node)
    const declaredByNativeModule = symbol.declarations?.some(
      (declaration) => canonicalPath(declaration.getSourceFile().fileName) === canonicalPath(nativeDeclarations),
    )
    if (declaredByNativeModule && Object.hasOwn(nativeFunctions, symbol.name)) {
      return symbol.name as NativeFunction
    }
    return undefined
  }

  identifier(node: ts.Identifier): string {
    const symbol = this.symbol(node)
    const existing = this.names.get(symbol)
    if (existing) return existing
    const declaration = symbol.valueDeclaration
    if (!declaration || declaration.getSourceFile().isDeclarationFile) {
      return fail(node, `Value ${node.text} has no implementation in this script.`)
    }
    const identifier = this.allocate(symbol.name)
    this.names.set(symbol, identifier)
    return identifier
  }

  isModuleVariable(node: ts.Identifier): boolean {
    const declaration = this.symbol(node).valueDeclaration
    if (!declaration || !ts.isVariableDeclaration(declaration)) return false
    let scope: ts.Node = declaration.parent
    while (!ts.isSourceFile(scope) && !ts.isFunctionLike(scope)) scope = scope.parent
    return ts.isSourceFile(scope)
  }

  allocate(label: string): string {
    const encoded = label.replace(/[^a-zA-Z0-9_]/gu, (character) => {
      return `_u${character.codePointAt(0)?.toString(16)}_`
    })
    const base = /^runtime_/i.test(encoded) ? `ts_value_${encoded}` : `ts_${encoded}`
    let result = base
    let suffix = 2
    while (this.allocated.has(result.toLowerCase())) result = `${base}_${suffix++}`
    this.allocated.add(result.toLowerCase())
    return result
  }
}

export function integerParameter(native: NativeFunction, index: number): boolean {
  const indices: readonly number[] = nativeFunctions[native]
  return indices.includes(index)
}
