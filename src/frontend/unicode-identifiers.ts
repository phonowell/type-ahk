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

// TypeScript reserves identifier-shaped constructor names even on static
// generators and accessors. Parse static names as ordinary string keys and
// escaped instance names as keywords, retaining each original source span.
function restoreClassMembers(file: ts.SourceFile, options: ts.ScriptTarget | ts.CreateSourceFileOptions): ts.SourceFile {
  if (!file.text.includes('static') && !file.text.includes('\\u')) return file
  const keys = new Set<number>()
  let chars: string[] | undefined
  const visit = (node: ts.Node): void => {
    if (ts.isConstructorDeclaration(node) || ts.isMethodDeclaration(node) || ts.isAccessor(node)) {
      const name = ts.isConstructorDeclaration(node)
        ? node.getChildren(file).find(n => n.kind === ts.SyntaxKind.ConstructorKeyword || ts.isStringLiteral(n))
        : ts.isIdentifier(node.name) && node.name.text === 'constructor' ? node.name : undefined
      if (name && ts.isClassLike(node.parent)) {
        const start = name.getStart(file)
        if (node.modifiers?.some(m => m.kind === ts.SyntaxKind.StaticKeyword)) {
          keys.add(start)
          chars ??= file.text.split('')
          chars.fill('$', start, name.end)
          chars[start] = chars[name.end - 1] = '"'
        } else if (ts.isConstructorDeclaration(node) && name.kind === ts.SyntaxKind.ConstructorKeyword &&
            file.text.slice(start, name.end).includes('\\')) {
          chars ??= file.text.split('')
          chars.fill('', start, name.end)
          chars[start] = 'constructor'.padEnd(name.end - start)
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  if (!chars) return file
  const source = retryIdentifiers(ts.createSourceFile(file.fileName, chars.join(''), options, true), options)
  const restore = (node: ts.Node): void => {
    if (ts.isStringLiteral(node) && keys.has(node.getStart(source))) Object.assign(node, { text: 'constructor' })
    ts.forEachChild(node, restore)
  }
  restore(source)
  source.text = file.text
  return source
}

// Grouping changes offsets. Finish all length-preserving repairs on the
// grouped text before retryJavaScript restores the original coordinates.
export function parseJavaScript(file: ts.SourceFile, options: ts.ScriptTarget | ts.CreateSourceFileOptions,
  goal: JavaScriptSourceType): ts.SourceFile {
  const prepare = (input: ts.SourceFile) => restoreClassMembers(retryIdentifiers(input, options), options)
  return retryJavaScript(prepare(file), goal, text => prepare(ts.createSourceFile(file.fileName, text, options, true)))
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
      if (!javascript) return retryIdentifiers(file, args[1])
      const result = parseJavaScript(file, args[1], javascript)
      if (view) preserveSource(result, view.original)
      return result
    },
  }
}
