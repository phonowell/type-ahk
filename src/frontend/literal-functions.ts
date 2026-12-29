import ts from 'typescript'
import { parse } from 'acorn'
import { javaScriptGrammar, preserveSource } from './javascript-grammar.js'
import { setGeneratedOrigin } from './diagnostic.js'
import { evalCompletion } from './eval-completion.js'
import { sourceAlternatives } from './source-alternatives.js'
import { restoreClassMembers } from './unicode-identifiers.js'
import { classHeritage } from './classes.js'

function generatedJavaScript(path: string, text: string): ts.SourceFile {
  const target = ts.ScriptTarget.Latest
  return restoreClassMembers(ts.createSourceFile(path, text, target, true), target)
}

export type FunctionSource =
  | { readonly syntaxError: string; readonly indirect?: true }
  | { readonly expression: ts.FunctionExpression; readonly source: string; readonly strict: boolean }

type SpecialKind = 'Async' | 'Generator' | 'AsyncGenerator'

export type LiteralFunction = FunctionSource
  | { readonly viaCall: FunctionSource }
  | { readonly special: SpecialKind | 'Function'; readonly derived?: true; readonly compiled: FunctionSource }
  | { readonly evaluation: ts.ArrowFunction; readonly direct: boolean; readonly comment?: [number, number, boolean] }
  | { readonly alternatives: readonly { readonly arguments: readonly string[]; readonly function: FunctionSource }[] }

const templateCaches = new WeakMap<ts.SourceFile, ts.Identifier>()
export function evalTemplateCache(file: ts.SourceFile): ts.Identifier | undefined {
  return templateCaches.get(file)
}

const constructorBodies = new WeakSet<ts.SourceFile>()

export function isFunctionConstructorBody(file: ts.SourceFile): boolean {
  return constructorBodies.has(file)
}

const evalBodies = new WeakMap<ts.Node, ts.ConciseBody>()
const indirectEvalSources = new WeakSet<ts.SourceFile>()
export function isIndirectEval(file: ts.SourceFile): boolean {
  return indirectEvalSources.has(file)
}

const directEvalSources = new WeakMap<ts.SourceFile, ts.CallExpression>()

export function literalEvalUses(node: ts.Node, visitor: (candidate: ts.Node) => true | undefined): true | undefined {
  const body = evalBodies.get(node)
  return body && visitor(body)
}

export function directEvalOrigin(file: ts.SourceFile): ts.CallExpression | undefined {
  return directEvalSources.get(file)
}

export function literalFunctions(
  program: ts.Program, host: ts.CompilerHost, files: readonly ts.SourceFile[],
): { program: ts.Program; sites: ReadonlyMap<ts.Node, LiteralFunction>; bindings: ReadonlyMap<ts.Symbol, ts.Symbol> } {
  const sites = new Map<ts.Node, LiteralFunction>()
  const bindings = new Map<ts.Symbol, ts.Symbol>()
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
    if (ts.isCallExpression(node) && !node.questionDotToken && node.arguments.length === 1 &&
        ts.isBinaryExpression(node.arguments[0]!) && evalKind(node.expression) === 'direct') {
      const arg = node.arguments[0] as ts.BinaryExpression
      if (arg.operatorToken.kind === ts.SyntaxKind.PlusToken && ts.isStringLiteralLike(arg.right) &&
          ts.isBinaryExpression(arg.left) && arg.left.operatorToken.kind === ts.SyntaxKind.PlusToken &&
          ts.isStringLiteralLike(arg.left.left)) {
        const prefix = arg.left.left.text, suffix = arg.right.text
        const line = /^\/\/[^\r\n\u2028\u2029]*$/u.test(prefix) && !/[\r\n\u2028\u2029]/u.test(suffix)
        const block = prefix.startsWith('/*') && !prefix.endsWith('*') && !prefix.includes('*/') &&
          !suffix.startsWith('/') && suffix.endsWith('*/') && suffix.indexOf('*/') === suffix.length - 2
        if (line || block) {
          prepareEval(node, line ? suffix : '', true)
          const site = sites.get(node)
          if (site && 'evaluation' in site) sites.set(node, { ...site, comment: [prefix.length, suffix.length, line] })
          else sites.delete(node)
        }
      }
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
    if ((ts.isCallExpression(node) || ts.isNewExpression(node)) && ts.isIdentifier(node.expression) &&
        !(ts.isCallExpression(node) && node.questionDotToken) && node.arguments?.length && node.arguments.every(ts.isStringLiteralLike)) {
      const declaration = checker.getSymbolAtLocation(node.expression)?.valueDeclaration
      if (ts.isNewExpression(node) && declaration && ts.isClassDeclaration(declaration) && !declaration.members.length) {
        const parent = classHeritage(declaration)
        if (parent && ts.isIdentifier(parent)) {
          const builtin = parent.text === 'Function' && checker.getSymbolAtLocation(parent)?.declarations?.some(
            declaration => program.isSourceFileDefaultLibrary(declaration.getSourceFile()))
          const baseKind = constructorKind(parent)
          if (builtin || baseKind) {
            const args = node.arguments.map(arg => (arg as ts.StringLiteralLike).text)
            sites.set(node, { special: baseKind ?? 'Function', derived: true, compiled: prepareFunction(node, args, 0, baseKind) })
          }
        }
      }
      const special = constructorKind(node.expression)
      if (special) {
        const args = node.arguments.map(arg => (arg as ts.StringLiteralLike).text)
        sites.set(node, { special, compiled: prepareFunction(node, args, 0, special) })
      }
    }
    if (ts.isCallExpression(node) && !ts.isOptionalChain(node) && ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === 'call' && ts.isIdentifier(node.expression.expression) &&
        node.expression.expression.text === 'Function' && node.arguments.length > 1 &&
        !ts.isSpreadElement(node.arguments[0]!) && node.arguments.slice(1).every(ts.isStringLiteralLike) &&
        checker.getSymbolAtLocation(node.expression.expression)?.declarations?.some(declaration =>
          program.isSourceFileDefaultLibrary(declaration.getSourceFile()))) {
      sites.set(node, { viaCall: prepareFunction(node, node.arguments.slice(1).map(arg => (arg as ts.StringLiteralLike).text), 0) })
    }
    ts.forEachChild(node, visit)
  }

  function constructorKind(identifier: ts.Identifier): SpecialKind | undefined {
    const declaration = checker.getSymbolAtLocation(identifier)?.valueDeclaration
    if (!declaration || !ts.isVariableDeclaration(declaration)) return
    const access = declaration.initializer
    if (!access || !ts.isPropertyAccessExpression(access) || access.name.text !== 'constructor') return
    let value: ts.Node = access.expression
    if (ts.isCallExpression(value) && ts.isPropertyAccessExpression(value.expression) &&
        value.expression.name.text === 'getPrototypeOf' && value.arguments.length === 1) value = value.arguments[0]!
    while (ts.isParenthesizedExpression(value)) value = value.expression
    if (ts.isIdentifier(value)) value = checker.getSymbolAtLocation(value)?.valueDeclaration ?? value
    if (!ts.isFunctionExpression(value) && !ts.isArrowFunction(value) && !ts.isFunctionDeclaration(value)) return
    const async = value.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.AsyncKeyword)
    return value.asteriskToken ? async ? 'AsyncGenerator' : 'Generator' : async ? 'Async' : undefined
  }

  function prepareFunction(node: ts.Node, strings: readonly string[], index: number, special?: SpecialKind): FunctionSource {
    const parameters = strings.slice(0, -1).join(',')
    const body = strings.at(-1) ?? ''
    const keyword = special === 'Async' ? 'async function' : special === 'Generator' ? 'function*'
      : special === 'AsyncGenerator' ? 'async function*' : 'function'
    const head = `${keyword} anonymous(${parameters}\n) {`
    const source = `${head}\n${body}\n}`
    try {
      const parsed = parse(source, { ecmaVersion: 'latest' })
      const functionNode = parsed.body[0]
      if (parsed.body.length !== 1 || functionNode?.type !== 'FunctionDeclaration' ||
          functionNode.body.start !== head.length - 1 || functionNode.end !== source.length) {
        throw new SyntaxError('Invalid Function parameter list or body')
      }
      const strict = hasUseStrict(functionNode.body.body)
      const expression = `(${keyword} (${parameters}\n) {\n${body}\n})`
      const path = `${node.getSourceFile().fileName}.__function_${node.getStart()}_${index}.ts`
      const normalized = /<!--|-->|\\u/u.test(expression)
        ? javaScriptGrammar(path, expression, 'script') : expression
      const wrap = (body: string) => `// @ts-nocheck\nexport default ${body}\n`
      const text = wrap(typeof normalized === 'string' ? normalized : expression)
      const generated = generatedJavaScript(path, text)
      if (normalized !== expression) preserveSource(generated, wrap(expression))
      constructorBodies.add(generated)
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
    if (aliases && declaration && ts.isVariableDeclaration(declaration) && declaration.initializer && evalKind(declaration.initializer, false)) return 'indirect'
  }

  function prepareEval(node: ts.CallExpression, source: string, direct: boolean): void {
    // The generated wrapper moves the first line away from the start of the script.
    if (source.startsWith("#!")) source = "//" + source.slice(2)
    let prefix: string
    let statements: ReturnType<typeof parse>['body']
    try {
      ;({ prefix, statements } = parseEval(node, source, direct))
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error
      sites.set(node, direct ? { syntaxError: error.message } : { syntaxError: error.message, indirect: true })
      return
    }
    if (!direct && !hasUseStrict(statements)) {
      const outer = node.getSourceFile().statements
      const lexicals = new Set(outer.flatMap(statement => {
        if (ts.isClassDeclaration(statement) && statement.name) return [statement.name.text]
        if (!ts.isVariableStatement(statement) || !(statement.declarationList.flags & ts.NodeFlags.BlockScoped)) return []
        return statement.declarationList.declarations.flatMap(({ name }) => ts.isIdentifier(name) ? [name.text] : [])
      }))
      for (const statement of statements) {
        if (statement.type === 'VariableDeclaration' && statement.kind === 'var' &&
            statement.declarations.some(({ id }) => id.type === 'Identifier' && lexicals.has(id.name))) {
          sites.set(node, { syntaxError: 'Conflicting global lexical declaration', indirect: true })
          return
        }
      }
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
    let cache = completion + 'Templates'
    while (source.includes(cache) || names.has(cache)) cache += '_'
    const cacheDeclaration = source.includes('`') ? 'const ' + cache + ' = {};\n' : ''
    const body = `// @ts-nocheck\n${declarations}export default (() => {\nlet ${completion}: any;\n${cacheDeclaration}${evaluated.slice(prefix.length)}\nreturn ${completion};\n})`
    const path = `${node.getSourceFile().fileName}.__eval_${node.getStart()}.ts`
    const generated = generatedJavaScript(path, body)
    setGeneratedOrigin(generated, node)
    const statement = generated.statements.at(-1)
    if (!statement || !ts.isExportAssignment(statement) || !ts.isParenthesizedExpression(statement.expression) ||
        !ts.isArrowFunction(statement.expression.expression)) return
    const block = statement.expression.expression.body
    const local = ts.isBlock(block) && block.statements[1]
    if (cacheDeclaration && local && ts.isVariableStatement(local)) {
      const identifier = local.declarationList.declarations[0]?.name
      if (identifier && ts.isIdentifier(identifier)) templateCaches.set(generated, identifier)
    }
    const context = direct && enclosingEvalContext(node)
    if (context && (ts.isPropertyDeclaration(context) || ts.isClassStaticBlockDeclaration(context)) &&
        containsArguments(statement.expression.expression.body)) {
      sites.set(node, { syntaxError: 'arguments is not allowed in a class initializer' })
      return
    }
    sources.set(path, generated)
    lexicalSources.set(generated, names)
    sites.set(node, { evaluation: statement.expression.expression, direct })
    if (direct) {
      evalBodies.set(node, statement.expression.expression.body)
      directEvalSources.set(generated, node)
    } else indirectEvalSources.add(generated)
  }
}

// Arrows inherit the class initializer's arguments restriction. Regular functions
// introduce their own arguments binding, except in a computed method name.
function containsArguments(node: ts.Node): true | undefined {
  if (ts.isFunctionLike(node) && !ts.isArrowFunction(node)) {
    return node.name && ts.isComputedPropertyName(node.name) ? containsArguments(node.name.expression) : undefined
  }
  if (ts.isIdentifier(node) && node.text === 'arguments') {
    const parent = node.parent
    if ((ts.isPropertyAccessExpression(parent) || ts.isPropertyAssignment(parent) ||
        ts.isPropertyDeclaration(parent)) && parent.name === node) return
    if (ts.isLabeledStatement(parent) || ts.isBreakStatement(parent) || ts.isContinueStatement(parent)) return
    return true
  }
  return ts.forEachChild(node, containsArguments)
}

function enclosingEvalContext(node: ts.Node): ts.FunctionLikeDeclaration | ts.ClassStaticBlockDeclaration | ts.PropertyDeclaration | undefined {
  for (let child = node; child.parent; child = child.parent) {
    const owner = child.parent
    if (ts.isClassStaticBlockDeclaration(owner) || ts.isPropertyDeclaration(owner) && owner.initializer === child) return owner
    if (ts.isFunctionLike(owner) && !ts.isArrowFunction(owner) && 'body' in owner &&
        (!owner.name || owner.name !== child || !ts.isComputedPropertyName(child))) return owner
  }
}

function parseEval(node: ts.CallExpression, source: string, direct: boolean) {
  const options = { ecmaVersion: 'latest' as const }
  const directive = direct ? '"use strict";\n' : ''
  const context = direct ? enclosingEvalContext(node) : undefined
  if (!context) return { prefix: directive, statements: parse(directive + source, options).body.slice(direct ? 1 : 0) }
  const privateNames = new Set<string>()
  for (let parent: ts.Node | undefined = node.parent; parent; parent = parent.parent) {
    if (!ts.isClassLike(parent)) continue
    for (const member of parent.members) {
      if (member.name && ts.isPrivateIdentifier(member.name)) privateNames.add(member.name.text)
    }
  }
  const fields = [...privateNames].map(name => name + ';').join('\n')
  const fieldContext = ts.isPropertyDeclaration(context) || ts.isClassStaticBlockDeclaration(context)
  const constructor = ts.isConstructorDeclaration(context)
  const method = ts.isMethodDeclaration(context) || ts.isAccessor(context)
  const derived = constructor && ts.isClassLike(context.parent) && !!classHeritage(context.parent)
  if (!fieldContext && !constructor && !method && !privateNames.size) {
    const prefix = 'function __typeAhkEvalContext(){\n' + directive
    const body = parse(prefix + source + '\n}', options).body[0]
    if (body?.type !== 'FunctionDeclaration' || body.end !== prefix.length + source.length + 2) {
      throw new SyntaxError('Invalid eval source')
    }
    return { prefix, statements: body.body.body.slice(1) }
  }
  const header = fieldContext ? 'static {' : constructor ? 'constructor(){' : '__typeAhkEvalContext(){'
  const nested = !fieldContext && !constructor && !method
  const prefix = `class __typeAhkEvalClass${derived ? ' extends Object' : ''}{\n${fields}\n${header}\n` +
    (nested ? 'function __typeAhkEvalFunction(){\n' : '') + directive
  const body = parse(prefix + source + (nested ? '\n}}}' : '\n}}'), options).body[0]
  if (body?.type !== 'ClassDeclaration' || body.end !== prefix.length + source.length + (nested ? 4 : 3)) {
    throw new SyntaxError('Invalid eval source')
  }
  const entry = body.body.body.at(-1)
  if (entry?.type === 'StaticBlock') return { prefix, statements: entry.body.slice(1) }
  if (entry?.type !== 'MethodDefinition') throw new SyntaxError('Invalid eval source')
  const statements = entry.value.body.body
  if (!nested) return { prefix, statements: statements.slice(1) }
  const inner = statements[0]
  if (inner?.type !== 'FunctionDeclaration') throw new SyntaxError('Invalid eval source')
  return { prefix, statements: inner.body.body.slice(1) }
}

function hasUseStrict(statements: ReturnType<typeof parse>['body']): boolean {
  for (const statement of statements) {
    if (statement.type !== 'ExpressionStatement' || statement.directive === undefined) return false
    if (statement.directive === 'use strict') return true
  }
  return false
}
