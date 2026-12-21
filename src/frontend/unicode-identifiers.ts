import { tokenizer } from 'acorn'
import ts from 'typescript'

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

export function withUnicodeIdentifiers(host: ts.CompilerHost): ts.CompilerHost {
  return {
    ...host,
    getSourceFile(...args) {
      const file = host.getSourceFile(...args)
      return file && !file.isDeclarationFile ? retryIdentifiers(file, args[1]) : file
    },
  }
}
