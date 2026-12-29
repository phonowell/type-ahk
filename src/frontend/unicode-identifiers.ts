import { resolve } from 'node:path'
import { tokenizer } from 'acorn'
import ts from 'typescript'
import { retryJavaScript } from './javascript-reparse.js'
import { preserveSource, type JavaScriptSourceType } from './javascript-grammar.js'

// Acorn tracks newer Unicode editions than the TypeScript scanner. Only
// retry files rejected by the scanner. Preserve all offsets and restore the
// decoded names before TypeScript binds declarations and references.
function retryIdentifiers(file: ts.SourceFile, options: ts.ScriptTarget | ts.CreateSourceFileOptions): ts.SourceFile {
  const parsed = file as ts.SourceFile & { parseDiagnostics?: readonly ts.Diagnostic[] }
  if (!parsed.parseDiagnostics?.some(error => error.code === 1127)) return file
  const replacements = new Map<number, { end: number; text: string }>()
  const parts: string[] = []
  let cursor = 0
  try {
    for (const token of tokenizer(file.text, { ecmaVersion: 'latest' })) {
      const privateName = token.type.label === 'privateId'
      if (!privateName && token.type.label !== 'name') continue
      if (!('value' in token) || typeof token.value !== 'string') return file
      const value = token.value
      if ([...value].every((char, index) => (index ? ts.isIdentifierPart : ts.isIdentifierStart)(
        char.codePointAt(0)!, ts.ScriptTarget.Latest))) continue
      const { start, end } = token
      const prefix = privateName ? '#' : ''
      replacements.set(start, { end, text: prefix + value })
      parts.push(file.text.slice(cursor, start), prefix + '$'.repeat(end - start - prefix.length))
      cursor = end
    }
  } catch (error) {
    if (error instanceof SyntaxError) return file
    throw error
  }
  if (!replacements.size) return file
  const source = ts.createSourceFile(file.fileName, parts.join('') + file.text.slice(cursor), options, true)
  const restore = (node: ts.Node): void => {
    if (ts.isIdentifier(node) || ts.isPrivateIdentifier(node)) {
      const start = node.getStart(source)
      const original = replacements.get(start)
      if (original && node.end === original.end) {
        Object.assign(node, { escapedText: ts.escapeLeadingUnderscores(original.text) })
        replacements.delete(start)
      }
    } else ts.forEachChild(node, restore)
  }
  restore(source)
  if (replacements.size) return file
  source.text = file.text
  return source
}

// TypeScript parses static constructor() as an instance constructor. In a
// validated JavaScript class it is an ordinary method, including async forms.
function restoreStaticMethods(file: ts.SourceFile, options: ts.ScriptTarget | ts.CreateSourceFileOptions): ts.SourceFile {
  if (!file.text.includes('static')) return file
  const names = new Map<number, number>()
  const visit = (node: ts.Node): void => {
    if (ts.isConstructorDeclaration(node) && node.modifiers?.some(m => m.kind === ts.SyntaxKind.StaticKeyword)) {
      const token = node.getChildren(file).find(n => n.kind === ts.SyntaxKind.ConstructorKeyword || ts.isStringLiteral(n))
      if (token) names.set(token.getStart(file), token.end)
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  if (!names.size) return file
  const chars = file.text.split('')
  for (const [start, end] of names) chars.fill('$', start, end)
  const source = retryIdentifiers(ts.createSourceFile(file.fileName, chars.join(''), options, true), options)
  const restore = (node: ts.Node): void => {
    if (ts.isMethodDeclaration(node) && ts.isIdentifier(node.name) && names.has(node.name.getStart(source)))
      Object.assign(node.name, { escapedText: 'constructor' })
    ts.forEachChild(node, restore)
  }
  restore(source)
  source.text = file.text
  return source
}

export interface SourceRepair {
  path: string
  original: string
  parsed: string
}

export function withUnicodeIdentifiers(host: ts.CompilerHost, javascript?: JavaScriptSourceType, repair?: SourceRepair): ts.CompilerHost {
  return {
    ...host,
    getSourceFile(...args) {
      const view = repair && resolve(args[0]) === repair.path ? repair : undefined
      const file = view ? ts.createSourceFile(args[0], view.parsed, args[1], true) : host.getSourceFile(...args)
      if (!file || file.isDeclarationFile) return file
      const source = retryIdentifiers(file, args[1])
      if (!javascript) return source
      const result = restoreStaticMethods(retryJavaScript(source, args[1], javascript), args[1])
      if (view) preserveSource(result, view.original)
      return result
    },
  }
}
