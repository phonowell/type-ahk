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
    // The enclosing method owns these evaluation environments.
    if (direct && /\bsuper\b|\bnew\s*\.\s*target\b|\barguments\b/.test(source)) return
    if (direct && /#[\p{ID_Start}$_]/u.test(source)) {
      for (let owner = node.parent; owner; owner = owner.parent) {
        if (ts.isClassLike(owner)) return
      }
    }
    const prefix = direct ? '"use strict";\n' : ''
    let programNode: ReturnType<typeof parse>
    try {
      programNode = parse(prefix + source, { ecmaVersion: 'latest' })
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error
      sites.set(node, direct ? { syntaxError: error.message } : { syntaxError: error.message, indirect: true })
      return
    }
    const statements = direct ? programNode.body.slice(1) : programNode.body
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
    const evaluated = evalCompletion(prefix + source, statements, completion)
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
  }
}

function hasUseStrict(statements: ReturnType<typeof parse>['body']): boolean {
  for (const statement of statements) {
    if (statement.type !== 'ExpressionStatement' || statement.directive === undefined) return false
    if (statement.directive === 'use strict') return true
  }
  return false
}
