import ts from 'typescript'
import { parse } from 'acorn'
import { setGeneratedOrigin } from './diagnostic.js'
import { evalCompletion } from './eval-completion.js'
import { sourceAlternatives } from './source-alternatives.js'

export type FunctionSource =
  | { readonly syntaxError: string; readonly indirect?: true }
  | { readonly expression: ts.FunctionExpression; readonly source: string; readonly strict: boolean }

export type LiteralFunction = FunctionSource
  | { readonly evaluation: ts.ArrowFunction; readonly direct: boolean }
  | { readonly alternatives: readonly { readonly arguments: readonly string[]; readonly function: FunctionSource }[] }

const evalBodies = new WeakMap<ts.Node, ts.ConciseBody>()
const directEvalSources = new WeakSet<ts.SourceFile>()

export function literalEvalUses(node: ts.Node, visitor: (candidate: ts.Node) => true | undefined): true | undefined {
  const body = evalBodies.get(node)
  return body && visitor(body)
}

export function isDirectEvalSource(file: ts.SourceFile): boolean {
  return directEvalSources.has(file)
}

export function literalFunctions(
  program: ts.Program, host: ts.CompilerHost | undefined, files: readonly ts.SourceFile[],
): { program: ts.Program; sites: ReadonlyMap<ts.Node, LiteralFunction>; bindings: ReadonlyMap<ts.Symbol, ts.Symbol> } {
  const sites = new Map<ts.Node, LiteralFunction>()
  const bindings = new Map<ts.Symbol, ts.Symbol>()
  if (!host) return { program, sites, bindings }
  const checker = program.getTypeChecker()
  const alternatives = sourceAlternatives(checker, files)
  const sources = new Map<string, ts.SourceFile>()
  const lexicalSources = new Map<ts.SourceFile, ReadonlyMap<string, ts.Symbol>>()
  for (const file of files) ts.forEachChild(file, visit)
  if (!sources.size) return { program, sites, bindings }
  const generatedHost: ts.CompilerHost = {
    ...host,
    getSourceFile: (file, ...arguments_) =>
      sources.get(file) ?? program.getSourceFile(file) ?? host.getSourceFile(file, ...arguments_),
    fileExists: file => sources.has(file) || host.fileExists(file),
    readFile: file => sources.get(file)?.text ?? host.readFile(file),
  }
  const expanded = ts.createProgram({
    rootNames: [...program.getRootFileNames(), ...sources.keys()], options: program.getCompilerOptions(),
    host: generatedHost, oldProgram: program,
  })
  const expandedChecker = expanded.getTypeChecker()
  for (const [file, names] of lexicalSources) {
    for (const statement of file.statements) {
      if (!ts.isVariableStatement(statement)) continue
      for (const { name } of statement.declarationList.declarations) {
        if (!ts.isIdentifier(name)) continue
        const introduced = expandedChecker.getSymbolAtLocation(name)
        const binding = names.get(name.text)
        if (introduced && binding) bindings.set(introduced, binding)
      }
    }
  }
  return { program: expanded, sites, bindings }

  function visit(node: ts.Node): void {
    if (ts.isCallExpression(node) && node.arguments.length === 1 && !node.questionDotToken &&
        ts.isStringLiteralLike(node.arguments[0]!)) {
      const kind = evalKind(node.expression)
      if (kind) prepareEval(node, (node.arguments[0] as ts.StringLiteralLike).text, kind === 'direct')
    }
    if ((ts.isCallExpression(node) || ts.isNewExpression(node)) && ts.isIdentifier(node.expression) &&
        node.expression.text === 'Function' && !(ts.isCallExpression(node) && node.questionDotToken) &&
        checker.getSymbolAtLocation(node.expression)?.declarations?.some(declaration =>
          program.isSourceFileDefaultLibrary(declaration.getSourceFile()))) {
      const args = node.arguments ?? []
      if (args.every(ts.isStringLiteralLike)) {
        sites.set(node, prepareFunction(node, args.map(argument => (argument as ts.StringLiteralLike).text), 0))
      } else {
        const variants = alternatives(args)
        if (variants.length) sites.set(node, { alternatives: variants.map((strings, index) => ({
          arguments: strings, function: prepareFunction(node, strings, index),
        })) })
      }
    }
    ts.forEachChild(node, visit)
  }

  function prepareFunction(node: ts.Node, strings: readonly string[], index: number): FunctionSource {
    const parameters = strings.slice(0, -1).join(',')
    const body = strings.at(-1) ?? ''
    const head = `function anonymous(${parameters}\n) {`
    const source = `${head}\n${body}\n}`
    try {
      const parsed = parse(source, { ecmaVersion: 'latest' })
      const functionNode = parsed.body[0]
      if (parsed.body.length !== 1 || functionNode?.type !== 'FunctionDeclaration' ||
          functionNode.body.start !== head.length - 1 || functionNode.end !== source.length) {
        throw new SyntaxError('Invalid Function parameter list or body')
      }
      const strict = hasUseStrict(functionNode.body.body)
      const text = `// @ts-nocheck\nexport default (function (${parameters}\n) {\n${body}\n})\n`
      const path = `${node.getSourceFile().fileName}.__function_${node.getStart()}_${index}.ts`
      const generated = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true)
      setGeneratedOrigin(generated, node)
      const statement = generated.statements[0]
      if (!statement || !ts.isExportAssignment(statement) || !ts.isParenthesizedExpression(statement.expression) ||
          !ts.isFunctionExpression(statement.expression.expression)) {
        throw new SyntaxError('The Function body could not be parsed')
      }
      sources.set(path, generated)
      return { expression: statement.expression.expression, source, strict }
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error
      return { syntaxError: error.message }
    }
  }

  function evalKind(callee: ts.Expression, aliases = true): 'direct' | 'indirect' | undefined {
    while (ts.isParenthesizedExpression(callee)) callee = callee.expression
    if (ts.isBinaryExpression(callee) && callee.operatorToken.kind === ts.SyntaxKind.CommaToken) {
      return evalKind(callee.right, aliases) ? 'indirect' : undefined
    }
    if (!ts.isIdentifier(callee)) return
    const symbol = checker.getSymbolAtLocation(callee)
    if (callee.text === 'eval' && symbol?.declarations?.some(declaration =>
      program.isSourceFileDefaultLibrary(declaration.getSourceFile()))) return 'direct'
    const declaration = symbol?.valueDeclaration
    if (aliases && declaration && ts.isVariableDeclaration(declaration) && declaration.parent.flags & ts.NodeFlags.Const &&
        declaration.initializer && evalKind(declaration.initializer, false)) return 'indirect'
  }

  function prepareEval(node: ts.CallExpression, source: string, direct: boolean): void {
    if (direct && /#[\p{ID_Start}$_]/u.test(source)) {
      for (let owner = node.parent; owner; owner = owner.parent) {
        if (ts.isClassLike(owner)) return
      }
    }
    const method = direct ? enclosingEvalContext(node) : undefined
    // A class constructor needs a separate binding for calls to super().
    if (method && ts.isConstructorDeclaration(method) && /\bsuper\s*\(/.test(source)) return
    const canUseSuper = !!method && (ts.isConstructorDeclaration(method) ||
      (ts.isMethodDeclaration(method) || ts.isAccessor(method)) && ts.isClassLike(method.parent))
    const directive = direct ? '"use strict";\n' : ''
    let prefix = directive
    let statements: ReturnType<typeof parse>['body']
    try {
      const options = { ecmaVersion: 'latest' as const, allowSuperOutsideMethod: canUseSuper }
      if (method && /\bnew\b/.test(source)) {
        prefix = 'function __typeAhkEvalContext() {\n' + directive
        const parsed = parse(prefix + source + '\n}', options).body[0]
        if (parsed?.type !== 'FunctionDeclaration' || parsed.body.end !== prefix.length + source.length + 2) {
          throw new SyntaxError('Invalid eval source')
        }
        statements = parsed.body.body.slice(1)
      } else {
        statements = parse(prefix + source, options).body.slice(direct ? 1 : 0)
      }
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error
      sites.set(node, direct ? { syntaxError: error.message } : { syntaxError: error.message, indirect: true })
      return
    }
    // Sloppy indirect declarations require a shared global variable environment.
    if (!direct && !hasUseStrict(statements) && /\b(?:var|function|with)\b/.test(source)) return
    const names = new Map<string, ts.Symbol>()
    for (const symbol of direct ? checker.getSymbolsInScope(node, ts.SymbolFlags.Value | ts.SymbolFlags.Alias) : []) {
      if (!/^[$_\p{ID_Start}][$\u200c\u200d_\p{ID_Continue}]*$/u.test(symbol.name) || symbol.name === 'arguments' ||
          !symbol.declarations?.some(declaration => !program.isSourceFileDefaultLibrary(declaration.getSourceFile()))) continue
      const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
      names.set(symbol.name, target)
    }
    let completion = '__typeAhkEvalCompletion'
    while (source.includes(completion) || names.has(completion)) completion += '_'
    let evaluated: string | undefined
    try {
      evaluated = evalCompletion(prefix + source, statements, completion)
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error
      sites.set(node, { syntaxError: error.message })
      return
    }
    if (evaluated === undefined) return
    const declarations = [...names.keys()].map(name => `declare let ${name}: any;\n`).join('')
    const body = `// @ts-nocheck\n${declarations}export default (() => {\nlet ${completion}: any;\n${evaluated.slice(prefix.length)}\nreturn ${completion};\n})`
    const path = `${node.getSourceFile().fileName}.__eval_${node.getStart()}.ts`
    const generated = ts.createSourceFile(path, body, ts.ScriptTarget.Latest, true)
    setGeneratedOrigin(generated, node)
    const statement = generated.statements.at(-1)
    if (!statement || !ts.isExportAssignment(statement) || !ts.isParenthesizedExpression(statement.expression) ||
        !ts.isArrowFunction(statement.expression.expression)) return
    sources.set(path, generated)
    lexicalSources.set(generated, names)
    sites.set(node, { evaluation: statement.expression.expression, direct })
    if (direct) {
      evalBodies.set(node, statement.expression.expression.body)
      directEvalSources.add(generated)
    }
  }
}

function enclosingEvalContext(node: ts.Node): ts.FunctionLikeDeclaration | undefined {
  for (let child = node; child.parent; child = child.parent) {
    const owner = child.parent
    if (ts.isClassStaticBlockDeclaration(owner) || ts.isPropertyDeclaration(owner) && owner.initializer === child) return
    if (ts.isFunctionLike(owner) && !ts.isArrowFunction(owner) && 'body' in owner &&
        (!owner.name || owner.name !== child || !ts.isComputedPropertyName(child))) return owner
  }
}

function hasUseStrict(statements: ReturnType<typeof parse>['body']): boolean {
  for (const statement of statements) {
    if (statement.type !== 'ExpressionStatement' || statement.directive === undefined) return false
    if (statement.directive === 'use strict') return true
  }
  return false
}
