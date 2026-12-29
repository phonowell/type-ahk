import ts from 'typescript'
import type { RuntimeFunction } from '../ahk.js'
import { fail } from './diagnostic.js'
import { canonicalPath } from './files.js'
import { directEvalOrigin, isFunctionConstructorBody, isIndirectEval } from './literal-functions.js'

const protocolMembers = new Map([
  ['next', 'ts_runtime_iteratorNext'],
  ['return', 'ts_runtime_iteratorReturn'],
  ['throw', 'ts_runtime_iteratorThrow'],
  ['done', 'ts_runtime_iteratorDoneMember'],
  ['value', 'ts_runtime_iteratorValueMember'],
  ['then', 'ts_runtime_promiseThenMember'],
  ['valueOf', 'ts_runtime_valueOfMember'],
  ['toString', 'ts_runtime_toStringMember'],
  ['constructor', 'ts_runtime_constructorMember'],
])

export interface NativeCall {
  name: string
  kind: 'function' | 'constructor'
  integerParameters: ReadonlySet<number>
  callbackParameters: ReadonlySet<number>
  outputParameters: ReadonlySet<number>
  runtime?: RuntimeFunction
}
type NativeBinding = NativeCall | { name: string; kind: 'value' }

function expressionExport(symbol: ts.Symbol): ts.ExportAssignment | undefined {
  return symbol.declarations?.find((declaration): declaration is ts.ExportAssignment =>
    ts.isExportAssignment(declaration) && !declaration.isExportEquals)
}

export function identifierSymbol(checker: ts.TypeChecker, node: ts.Identifier): ts.Symbol | undefined {
  return ts.isShorthandPropertyAssignment(node.parent) && node.parent.name === node
    ? checker.getShorthandAssignmentValueSymbol(node.parent)
    : checker.getSymbolAtLocation(node)
}

export function resolvedSymbol(checker: ts.TypeChecker, node: ts.Identifier): ts.Symbol {
  const symbol = identifierSymbol(checker, node)
  if (!symbol) return fail(node, `Unresolved value ${node.text}.`)
  return aliasTarget(checker, symbol)
}

function aliasTarget(checker: ts.TypeChecker, symbol: ts.Symbol): ts.Symbol {
  let target = symbol
  const seen = new Set<ts.Symbol>()
  while (target.flags & ts.SymbolFlags.Alias && !expressionExport(target)) {
    if (seen.has(target)) return checker.getAliasedSymbol(symbol)
    seen.add(target)
    const next = checker.getImmediateAliasedSymbol(target)
    if (!next) return checker.getAliasedSymbol(symbol)
    target = next
  }
  return target
}

export class Bindings {
  resolution?: import('./module-links.js').ExportResolution
  private readonly iterationScopes = new WeakSet<ts.Node>()
  private readonly allocated = new Set<string>()
  private readonly names = new Map<ts.Symbol, string>()
  private readonly publicMembers = new Map<string, string>()
  private readonly privateMembers = new Map<ts.ClassLikeDeclaration, Map<string, string>>()
  private readonly nativeBindings = new Map<ts.Symbol, NativeBinding>()
  private scriptFile?: ts.SourceFile
  private readonly scriptLexicals = new Map<string, ts.Symbol>()
  private readonly mergedVars = new WeakMap<ts.Identifier, ts.Symbol>()
  readonly heritageNames = new WeakMap<ts.Identifier, string>()
  private readonly runtimeClasses = new Set<ts.ClassDeclaration>()
  private readonly mutableFunctions = new Set<ts.FunctionDeclaration>()
  private readonly scriptBindings = new Set<ts.Symbol>()
  private readonly scriptFunctions = new Map<string, ts.FunctionDeclaration>()

  constructor(
    private readonly checker: ts.TypeChecker,
    private readonly libraryFunctions: ReadonlyMap<ts.Symbol, string>,
    private readonly nativeDeclarations: string,
    private readonly caseSensitive: boolean,
    private readonly isStandardFile: (file: ts.SourceFile) => boolean,
    private readonly lexicalBindings: ReadonlyMap<ts.Symbol, ts.Symbol> = new Map(),
  ) {}

  symbol(node: ts.Identifier): ts.Symbol {
    const merged = this.mergedVars.get(node)
    if (merged) return merged
    if (this.resolution?.imports.size) {
      const raw = identifierSymbol(this.checker, node)
      const target = raw && this.resolution.imports.get(raw)
      if (target) return target
    }
    const resolved = resolvedSymbol(this.checker, node)
    if (this.scriptFile === node.getSourceFile() && ts.isIdentifier(node) &&
        resolved.valueDeclaration && this.isStandardFile(resolved.valueDeclaration.getSourceFile())) {
      const local = this.scriptLexicals.get(node.text)
      if (local) return local
    }
    return this.lexicalBindings.get(resolved) ?? resolved
  }

  registerScript(file: ts.SourceFile, variables: readonly ts.Identifier[]): void {
    this.scriptFile = file
    for (const statement of file.statements) {
      if (!ts.isVariableStatement(statement) || !(statement.declarationList.flags & ts.NodeFlags.BlockScoped)) continue
      for (const declaration of statement.declarationList.declarations) {
        if (!ts.isIdentifier(declaration.name)) continue
        const local = this.checker.getSymbolAtLocation(declaration.name)
        if (local?.valueDeclaration === declaration) this.scriptLexicals.set(declaration.name.text, local)
      }
    }
    for (const statement of file.statements) {
      if (ts.isFunctionDeclaration(statement) && statement.name && statement.body) {
        this.scriptFunctions.set(statement.name.text, statement)
        this.scriptBindings.add(this.symbol(statement.name))
      }
    }
    for (const variable of variables) this.scriptBindings.add(this.symbol(variable))
  }

  isScriptFile(file: ts.SourceFile): boolean {
    return this.scriptFile === file
  }

  varInitializerTarget(node: ts.Identifier): ts.Identifier {
    // A simple catch parameter shadows the hoisted var during initialization.
    for (let scope = node.parent; scope; scope = scope.parent) {
      if (ts.isFunctionLike(scope) || ts.isClassStaticBlockDeclaration(scope)) break
      if (ts.isCatchClause(scope)) {
        const parameter = scope.variableDeclaration?.name
        if (parameter && ts.isIdentifier(parameter) && parameter.text === node.text) return parameter
      }
    }
    return node
  }

  isScriptBinding(node: ts.Identifier): boolean {
    const symbol = identifierSymbol(this.checker, node)
    if (!symbol) return false
    const target = aliasTarget(this.checker, symbol)
    return this.scriptBindings.has(this.lexicalBindings.get(target) ?? target)
  }

  isScriptReference(node: ts.Identifier): boolean {
    const file = node.getSourceFile()
    return this.isScriptBinding(node) || (this.scriptFile === file || isFunctionConstructorBody(file) || isIndirectEval(file) ||
      !!this.scriptFile && this.scriptFunctions.has(node.text)) && this.isRuntimeUnbound(node)
  }

  scriptFunction(node: ts.FunctionDeclaration): boolean {
    return ts.isSourceFile(node.parent) && this.isScriptFile(node.parent) && !!node.name && !!node.body
  }

  scriptFunctionDeclarations(): readonly ts.FunctionDeclaration[] {
    return [...this.scriptFunctions.values()].sort((left, right) => left.pos - right.pos)
  }

  isStrictScriptReference(node: ts.Identifier): boolean {
    for (let owner: ts.Node | undefined = node; owner; owner = owner.parent) {
      if (ts.isClassLike(owner)) return true
      const body = ts.isSourceFile(owner) ? owner
        : ts.isFunctionLike(owner) && 'body' in owner && owner.body && ts.isBlock(owner.body) ? owner.body : undefined
      if (!body) continue
      for (const statement of body.statements) {
        if (!ts.isExpressionStatement(statement) || !ts.isStringLiteral(statement.expression)) break
        const raw = statement.expression.getText()
        if (raw === '"use strict"' || raw === "'use strict'") return true
      }
    }
    return false
  }

  namespaceMember(node: ts.PropertyAccessExpression, writing = false): ts.Identifier | undefined {
    const receiver = node.expression
    if (!ts.isIdentifier(node.name)) return
    if (ts.isIdentifier(receiver) && receiver.text === 'Intl' && this.isStandard(receiver, 'Intl')) return
    const symbol = this.checker.getSymbolAtLocation(ts.isPropertyAccessExpression(receiver) ? receiver.name : receiver)
    if (!symbol) return
    if (symbol.declarations?.some(ts.isNamespaceImport)) {
      const file = this.checker.getAliasedSymbol(symbol).declarations?.find(ts.isSourceFile)
      if (file && this.resolution?.ambiguous.get(file)?.has(node.name.text)) return
    }
    if (symbol.declarations?.some(ts.isNamespaceImport)) return writing || !this.checker.getSymbolAtLocation(node.name) ? undefined : node.name
    const namespace = symbol.flags & ts.SymbolFlags.Alias ? this.checker.getAliasedSymbol(symbol) : symbol
    const member = this.checker.getSymbolAtLocation(node.name)
    return namespace.declarations?.some(ts.isModuleDeclaration) && !(member?.flags && member.flags & ts.SymbolFlags.EnumMember)
      ? node.name : undefined
  }

  defaultExport(node: ts.Declaration): string {
    const source = this.checker.getSymbolAtLocation(node.getSourceFile())
    const symbol = source && this.checker.getExportsOfModule(source).find((value) => value.name === 'default')
    if (!symbol) return fail(node, 'Default export could not be resolved.')
    return this.bindingName(symbol)
  }

  namespaceExports(module: ts.Symbol): [string, ts.Symbol][] {
    const exports = this.checker.getExportsOfModule(module)
    const file = module.declarations?.find(ts.isSourceFile)
    const ambiguous = file && this.resolution?.ambiguous.get(file)
    return exports
      .filter(symbol => !ambiguous?.has(symbol.name))
      .filter((symbol) => !symbol.declarations?.every((node) =>
        ts.isExportSpecifier(node) && (node.isTypeOnly || node.parent.parent.isTypeOnly)))
      .map((symbol): [string, ts.Symbol] => [symbol.name, aliasTarget(this.checker, symbol)])
      .filter(([, target]) => {
        const declaration = target.valueDeclaration ?? expressionExport(target)
        return declaration && !declaration.getSourceFile().isDeclarationFile &&
          !(ts.getCombinedModifierFlags(declaration) & ts.ModifierFlags.Ambient) &&
          !(ts.isEnumDeclaration(declaration) && declaration.modifiers?.some(({ kind }) => kind === ts.SyntaxKind.ConstKeyword))
      })
      .sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0)
  }

  moduleSymbol(file: ts.SourceFile): ts.Symbol | undefined {
    return this.checker.getSymbolAtLocation(file)
  }

  jsonBinding(file: ts.SourceFile): string {
    const value = this.moduleSymbol(file)?.exports?.get(ts.InternalSymbolName.Default)
    if (!value) return fail(file, 'JSON module export could not be resolved.')
    return this.bindingName(value)
  }

  exportedValue(symbol: ts.Symbol): string {
    return this.libraryFunctions.get(symbol) ?? this.bindingName(symbol)
  }

  enumConstant(node: ts.EnumMember | ts.PropertyAccessExpression | ts.ElementAccessExpression): string | number | undefined {
    return this.checker.getConstantValue(node)
  }

  libraryFunction(node: ts.Identifier): string | undefined {
    return this.libraryFunctions.get(this.symbol(node))
  }

  classMember(node: ts.Identifier | ts.PrivateIdentifier | ts.StringLiteralLike | ts.NumericLiteral): string {
    if (ts.isPrivateIdentifier(node)) {
      const owner = this.privateOwner(node)
      const members = this.privateMembers.get(owner) ?? new Map<string, string>()
      this.privateMembers.set(owner, members)
      const name = members.get(node.text) ?? this.allocate('private_' + node.text.slice(1))
      members.set(node.text, name)
      return name
    }
    return this.namedClassMember(node.text)
  }

  namedClassMember(source: string): string {
    const protocolMember = protocolMembers.get(source)
    if (protocolMember) return protocolMember
    const current = this.publicMembers.get(source) ?? this.allocate('member_' + source)
    this.publicMembers.set(source, current)
    return current
  }

  classKeys(): ReadonlyMap<string, string> {
    return new Map([...protocolMembers, ...this.publicMembers])
  }

  isMethod(node: ts.Node): boolean {
    if (ts.isPrivateIdentifier(node)) return this.privateDeclarations(node).some(ts.isMethodDeclaration)
    return !!this.checker.getSymbolAtLocation(node)?.declarations?.some((declaration) =>
      ts.isMethodDeclaration(declaration) || ts.isMethodSignature(declaration))
  }

  privateOwner(node: ts.PrivateIdentifier): ts.ClassLikeDeclaration {
    const owner = this.privateDeclarations(node)[0]?.parent
    if (!owner || !ts.isClassLike(owner)) return fail(node, 'Private member has no declaring class.')
    return owner
  }

  private privateDeclarations(node: ts.PrivateIdentifier): readonly ts.Declaration[] {
    const declarations = this.checker.getSymbolAtLocation(node)?.declarations
    if (declarations?.length) return declarations
    // An any-typed receiver can leave the property symbol unresolved. Private names remain lexical.
    for (let owner: ts.Node | undefined = node.parent; owner; owner = ts.isSourceFile(owner) ? directEvalOrigin(owner) : owner.parent) {
      if (!ts.isClassLike(owner)) continue
      const members = owner.members.filter(({ name }) => name && ts.isPrivateIdentifier(name) && name.text === node.text)
      if (members.length) return members
    }
    return []
  }

  isCatchBinding(node: ts.Identifier): boolean {
    if (!identifierSymbol(this.checker, node)) return false
    const declaration = this.symbol(node).valueDeclaration
    return !!declaration && ts.isVariableDeclaration(declaration) && ts.isCatchClause(declaration.parent)
  }

  isUndefined(node: ts.Identifier): boolean {
    return node.text === 'undefined' && this.symbol(node).valueDeclaration === undefined
  }

  isImplicitArguments(node: ts.Identifier): boolean {
    if (node.text !== 'arguments') return false
    const symbol = this.checker.getSymbolAtLocation(node)
    if (!symbol) return !!directEvalOrigin(node.getSourceFile())
    return !symbol.declarations?.length && !!(symbol.flags & ts.SymbolFlags.Transient)
  }

  isParameter(node: ts.Identifier): boolean {
    const declaration = this.symbol(node).valueDeclaration
    return !!declaration && ts.isParameter(declaration)
  }

  isStandard(node: ts.Identifier, name: string): boolean {
    if (node.text !== name || !identifierSymbol(this.checker, node)) return false
    return this.symbol(node).declarations?.some((declaration) => this.isStandardFile(declaration.getSourceFile())) ?? false
  }

  isGlobalThis(node: ts.Identifier): boolean {
    if (node.text !== 'globalThis') return false
    const symbol = identifierSymbol(this.checker, node)
    return !!symbol && !symbol.declarations?.length
  }

  isAddedProperty(receiver: ts.Expression, name: string): boolean {
    const type = this.checker.getTypeAtLocation(receiver)
    const declarations = this.checker.getPropertyOfType(type, name)?.declarations
    return !!declarations?.length && declarations.every((declaration) => !this.isStandardFile(declaration.getSourceFile()))
  }

  native(node: ts.Identifier): NativeBinding | undefined {
    return this.nativeBinding(this.symbol(node))
  }

  nativeMember(node: ts.PropertyAccessExpression): NativeBinding | undefined {
    const symbol = this.checker.getSymbolAtLocation(node.name)
    return symbol && this.nativeBinding(symbol)
  }

  private nativeBinding(symbol: ts.Symbol): NativeBinding | undefined {
    const cached = this.nativeBindings.get(symbol)
    if (cached) return cached
    const declaration = symbol.valueDeclaration
    if (!declaration || canonicalPath(declaration.getSourceFile().fileName, this.caseSensitive) !==
        canonicalPath(this.nativeDeclarations, this.caseSensitive)) return
    let binding: NativeBinding
    const constructor = ts.isClassDeclaration(declaration)
    const signature = constructor ? declaration.members.find(ts.isConstructorDeclaration)
      : ts.isFunctionDeclaration(declaration) || ts.isMethodDeclaration(declaration) || ts.isMethodSignature(declaration)
        ? declaration : undefined
    if (constructor || signature) {
      const tags = ts.getJSDocTags(signature ?? declaration)
      const parameters = (tagName: string): ReadonlySet<number> => {
        const tag = tags.find((item) => item.tagName.text === tagName)
        const names = new Set(ts.getTextOfJSDocComment(tag?.comment)?.trim().split(/\s+/))
        return new Set(signature?.parameters.flatMap(({ name }, index) =>
          ts.isIdentifier(name) && names.has(name.text) ? [index] : []))
      }
      const metadata = (name: string) => ts.getTextOfJSDocComment(tags.find((tag) => tag.tagName.text === name)?.comment)?.trim()
      const runtime = metadata('ahkRuntime') as RuntimeFunction | undefined
      binding = {
        name: metadata('ahkName') || symbol.name, kind: constructor ? 'constructor' : 'function',
        integerParameters: parameters('ahkInteger'),
        callbackParameters: parameters('ahkCallback'), outputParameters: parameters('ahkOut'),
        ...(runtime && { runtime }),
      }
    } else if (ts.isVariableDeclaration(declaration) || ts.isPropertySignature(declaration) || ts.isPropertyDeclaration(declaration)) {
      binding = { name: symbol.name, kind: 'value' }
    } else return
    this.nativeBindings.set(symbol, binding)
    return binding
  }

  isRuntimeUnbound(node: ts.Identifier): boolean {
    const raw = identifierSymbol(this.checker, node)
    if (!raw) return true
    const target = aliasTarget(this.checker, raw)
    const symbol = this.lexicalBindings.get(target) ?? target
    const declaration = symbol.valueDeclaration
    if (!declaration || this.libraryFunctions.has(symbol)) return false
    const file = declaration.getSourceFile()
    return !this.isStandardFile(file) &&
      canonicalPath(file.fileName, this.caseSensitive) !== canonicalPath(this.nativeDeclarations, this.caseSensitive) &&
      !!(file.isDeclarationFile || ts.getCombinedModifierFlags(declaration) & ts.ModifierFlags.Ambient)
  }

  lexicalDeclaration(node: ts.Identifier): ts.VariableDeclaration | undefined {
    const raw = identifierSymbol(this.checker, node)
    if (!raw) return
    let declaration: ts.Node | undefined = aliasTarget(this.checker, raw).valueDeclaration
    while (declaration && ts.isBindingElement(declaration)) declaration = declaration.parent.parent
    if (declaration && ts.isVariableDeclaration(declaration) && ts.isVariableDeclarationList(declaration.parent) &&
        declaration.parent.flags & ts.NodeFlags.BlockScoped) return declaration
  }

  isUnresolvableWrite(node: ts.Identifier): boolean {
    return this.isRuntimeUnbound(node) || this.isLoopHeadTDZ(node)
  }

  isLoopHeadTDZ(node: ts.Identifier): boolean {
    const loop = this.lexicalDeclaration(node)?.parent.parent
    if (!loop || !(ts.isForOfStatement(loop) || ts.isForInStatement(loop))) return false
    // The RHS closes over a separate environment which never gets initialized.
    return node.getSourceFile() === loop.getSourceFile() &&
      loop.expression.pos <= node.pos && node.end <= loop.expression.end
  }

  isImmutableBinding(node: ts.Identifier): boolean {
    const raw = identifierSymbol(this.checker, node)
    if (!raw) return false
    if (raw.flags & ts.SymbolFlags.Alias) return true
    const variable = this.lexicalDeclaration(node)
    if (variable && variable.parent.flags & ts.NodeFlags.Const) return true
    const target = aliasTarget(this.checker, raw)
    const declaration = (this.lexicalBindings.get(target) ?? target).valueDeclaration
    if (declaration && ts.isClassDeclaration(declaration)) {
      return !!ts.findAncestor(node, ancestor => ancestor === declaration)
    }
    return !!declaration && (ts.isFunctionExpression(declaration) || ts.isClassExpression(declaration))
  }

  identifier(node: ts.Identifier): string {
    const inner = this.heritageNames.get(node)
    if (inner) return inner
    const symbol = this.symbol(node)
    const declaration = symbol.valueDeclaration ?? expressionExport(symbol)
    if (!declaration || ts.isSourceFile(declaration) || declaration.getSourceFile().isDeclarationFile ||
        ts.getCombinedModifierFlags(declaration) & ts.ModifierFlags.Ambient) {
      return fail(node, `Value ${node.text} has no implementation in this script.`)
    }
    if (ts.isParameter(declaration) && ts.isParameterPropertyDeclaration(declaration, declaration.parent)) {
      const variable = this.checker.getSymbolsOfParameterPropertyDeclaration(declaration, symbol.name)
        .find((candidate) => candidate.flags & ts.SymbolFlags.FunctionScopedVariable)
      if (variable) return this.bindingName(variable)
    }
    return this.bindingName(symbol)
  }

  private bindingName(symbol: ts.Symbol): string {
    const existing = this.names.get(symbol)
    if (existing) return existing
    const identifier = this.allocate(symbol.name === 'default' ? 'default_export' : symbol.name)
    this.names.set(symbol, identifier)
    return identifier
  }

  isInitializedLocal(expression: ts.Expression): boolean {
    if (!ts.isIdentifier(expression)) return false
    const declaration = this.symbol(expression).valueDeclaration
    if (!declaration || declaration.getSourceFile() !== expression.getSourceFile() ||
        declaration.getSourceFile().isDeclarationFile) return false
    const list = declaration.parent
    if (!ts.isVariableDeclaration(declaration) || !ts.isVariableDeclarationList(list) ||
        !(list.flags & ts.NodeFlags.BlockScoped) || list.flags & ts.NodeFlags.Using) return false
    const statement = list.parent
    for (let child: ts.Node = expression; child.parent && !ts.isFunctionLike(child.parent); child = child.parent) {
      if ((ts.isForOfStatement(statement) || ts.isForInStatement(statement)) && child === statement.statement) return true
      if (ts.isForStatement(statement) && declaration.initializer && child.parent === statement && child !== list) return true
      if (ts.isVariableStatement(statement) && declaration.initializer && child.parent === statement.parent) {
        return child.pos >= statement.end
      }
    }
    return false
  }

  private readonly localInitializers = new Set<string>()

  recordLocalInitializer(name: string): void {
    this.localInitializers.add(name)
  }

  isModuleVariable(node: ts.Identifier): boolean {
    if (this.localInitializers.has(this.identifier(node))) return false
    let declaration: ts.Node | undefined = this.symbol(node).valueDeclaration
    if (declaration && ts.isClassDeclaration(declaration) && ts.isSourceFile(declaration.parent)) return true
    if (declaration && ts.isFunctionDeclaration(declaration) && this.isMutableFunction(declaration)) return ts.isSourceFile(declaration.parent)
    while (declaration && ts.isBindingElement(declaration)) declaration = declaration.parent.parent
    if (!declaration || !ts.isVariableDeclaration(declaration) || ts.isCatchClause(declaration.parent)) return false
    if (ts.isVariableDeclarationList(declaration.parent) && declaration.parent.flags & ts.NodeFlags.BlockScoped) {
      const statement = declaration.parent.parent
      if (!ts.isVariableStatement(statement)) return false
      let owner = statement.parent
      if (this.scriptFile === node.getSourceFile()) {
        while (ts.isBlock(owner)) owner = owner.parent
      }
      return ts.isSourceFile(owner) || ts.isModuleBlock(owner)
    }
    let scope: ts.Node = declaration.parent
    while (!ts.isSourceFile(scope) && !ts.isFunctionLike(scope)) scope = scope.parent
    return ts.isSourceFile(scope)
  }

  needsRuntimeClass(declaration: ts.ClassDeclaration): boolean {
    return this.runtimeClasses.has(declaration)
  }

  isMutableFunction(declaration: ts.FunctionDeclaration): boolean {
    return this.mutableFunctions.has(declaration)
  }

  analyzeBindings(file: ts.SourceFile): void {
    const mark = (loop: ts.IterationStatement) => {
      for (let owner: ts.Node = loop; !ts.isFunctionLike(owner); owner = owner.parent) {
        this.iterationScopes.add(owner)
        if (ts.isSourceFile(owner) || ts.isClassStaticBlockDeclaration(owner)) break
      }
    }
    const visit = (node: ts.Node): void => {
      if (ts.isTypeNode(node)) return
      if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && ts.isVariableDeclarationList(node.parent)
          && !(node.parent.flags & ts.NodeFlags.BlockScoped)) {
        const target = this.checker.resolveName(node.name.text, node, ts.SymbolFlags.Value, false)
        const fn = target?.valueDeclaration
        if (target && fn && ts.isFunctionDeclaration(fn) && ts.isBlock(fn.parent) &&
            ts.isFunctionLike(fn.parent.parent) && ts.findAncestor(node, ts.isFunctionLike) === fn.parent.parent) {
          this.mergedVars.set(node.name, target)
          this.mutableFunctions.add(fn)
        }
      }
      // A script can receive an alias of the global object from a function.
      // A same-named property write invalidates the builtin reference shortcut.
      if (file === this.scriptFile && ts.isBinaryExpression(node) &&
          node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && node.operatorToken.kind <= ts.SyntaxKind.LastAssignment) {
        const target = node.left
        const key = ts.isPropertyAccessExpression(target) ? target.name.text :
          ts.isElementAccessExpression(target) && ts.isStringLiteralLike(target.argumentExpression) ? target.argumentExpression.text : undefined
        const symbol = key && this.checker.resolveName(key, file, ts.SymbolFlags.Value, false)
        if (symbol && symbol.declarations?.some(declaration => this.isStandardFile(declaration.getSourceFile())))
          this.scriptBindings.add(symbol)
      }
      if (ts.isFunctionDeclaration(node) && node.body) {
        for (let owner = node.parent; !ts.isSourceFile(owner) && !ts.isFunctionLike(owner); owner = owner.parent) {
          if (ts.isIterationStatement(owner, false)) mark(owner)
        }
      }
      if ((ts.isForStatement(node) || ts.isForOfStatement(node)) && node.initializer &&
          ts.isVariableDeclarationList(node.initializer) && node.initializer.flags & ts.NodeFlags.Using) mark(node)
      if (ts.isIdentifier(node)) {
        const symbol = this.checker.getSymbolAtLocation(node)
        const declaration = symbol && aliasTarget(this.checker, symbol).valueDeclaration
        const parent = node.parent
        const write = ts.isBinaryExpression(parent) && node === parent.left &&
          parent.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && parent.operatorToken.kind <= ts.SyntaxKind.LastAssignment ||
          (ts.isPostfixUnaryExpression(parent) || ts.isPrefixUnaryExpression(parent)) &&
          (parent.operator === ts.SyntaxKind.PlusPlusToken || parent.operator === ts.SyntaxKind.MinusMinusToken)
        if (write && file === this.scriptFile && symbol && (this.isStandard(node, node.text) || this.isGlobalThis(node)))
          this.scriptBindings.add(symbol)
        if (declaration && (ts.isFunctionDeclaration(declaration) || ts.isClassDeclaration(declaration)) &&
            declaration.getSourceFile() === file && ts.isSourceFile(declaration.parent)) {
          if (ts.isClassDeclaration(declaration) && node.pos < declaration.pos) this.runtimeClasses.add(declaration)
          if (write) {
            if (ts.isClassDeclaration(declaration)) this.runtimeClasses.add(declaration)
            else if (file !== this.scriptFile) this.mutableFunctions.add(declaration)
          }
        }
        const loop = declaration && captureOwner(node, declaration)
        if (loop) mark(loop)
      }
      ts.forEachChild(node, visit)
    }
    visit(file)
  }

  needsIterationScope(node: ts.Node): boolean {
    return this.iterationScopes.has(node)
  }

  allocate(label: string): string {
    const encoded = label.replace(/[^a-zA-Z0-9_]/gu, (character) => {
      return `_u${character.codePointAt(0)?.toString(16)}_`
    })
    const prefixed = /^runtime_/i.test(encoded) ? `ts_value_${encoded}` : `ts_${encoded}`
    // Reserve room for generated suffixes within AHK’s 253-character limit.
    const base = prefixed.slice(0, 192)
    let result = base
    let suffix = 2
    while (this.allocated.has(result.toLowerCase())) result = `${base}_${suffix++}`
    this.allocated.add(result.toLowerCase())
    return result
  }
}

function captureOwner(node: ts.Identifier, declaration: ts.Declaration): ts.IterationStatement | undefined {
  let owner: ts.Node = declaration
  while (ts.isBindingElement(owner)) owner = owner.parent.parent
  if (ts.isVariableDeclaration(owner) && ts.isVariableDeclarationList(owner.parent) &&
      !(owner.parent.flags & ts.NodeFlags.BlockScoped)) return
  while (!ts.isFunctionLike(owner) && !ts.isSourceFile(owner)) {
    if (ts.isIterationStatement(owner, false)) {
      for (let reference: ts.Node = node; reference !== owner && !ts.isSourceFile(reference); reference = reference.parent) {
        if (ts.isFunctionLike(reference) || ts.isClassLike(reference)) return owner
      }
      return
    }
    owner = owner.parent
  }
}
