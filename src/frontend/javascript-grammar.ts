import { parse, type Node, type PropertyDefinition } from 'acorn'
import type ts from 'typescript'
import type { Diagnostic } from '../diagnostic.js'

export type JavaScriptSourceType = 'script' | 'module'

// Parser repairs preserve offsets, but TypeScript still needs the repaired
// trivia for getStart(). Only observable source reads use the original view.
const originals = new WeakMap<ts.SourceFile, string>()

export function preserveSource(file: ts.SourceFile, original: string): void {
  if (file.text !== original) originals.set(file, original)
}

export function originalSource(file: ts.SourceFile): string {
  return originals.get(file) ?? file.text
}

export function javaScriptGrammar(file: string, source: string, sourceType: JavaScriptSourceType): Diagnostic | string {
  try {
    const delimiters: number[] = []
    const tree = parse(source, {
      ecmaVersion: 'latest', sourceType, locations: true,
      onComment(block, _text, start) {
        if (!block && (source.startsWith('<!--', start) || source.startsWith('-->', start))) delimiters.push(start)
      },
    })
    if (delimiters.length) {
      const chars = source.split('')
      for (const start of delimiters) chars[start] = chars[start + 1] = '/'
      source = chars.join('')
    }
    return source.includes('\\u') ? explicitFieldBoundaries(source, tree) : source
  } catch (error) {
    if (!(error instanceof SyntaxError) || !('loc' in error)) throw error
    const { line, column } = error.loc as { line: number; column: number }
    return { code: 'AHK1010', file, line, column: column + 1, message: error.message.replace(/ \(\d+:\d+\)$/, '') }
  }
}

// TypeScript can consume an escaped field name as a modifier or accessor.
// Materialize only field boundaries confirmed by the JavaScript parser.
function explicitFieldBoundaries(source: string, tree: Node): string {
  const fields: PropertyDefinition[] = []
  const pending = [tree]
  while (pending.length) {
    const node = pending.pop()!
    if (node.type === 'PropertyDefinition') {
      const field = node as PropertyDefinition
      const { key, computed, value, end } = field
      if (!computed && !value && key.type === 'Identifier' && key.end === end &&
          source.slice(key.start, end).includes('\\u')) fields.push(field)
    }
    for (const child of Object.values(node)) {
      if (Array.isArray(child)) {
        for (const item of child) if (item?.type) pending.push(item)
      } else if (child?.type) pending.push(child)
    }
  }
  if (!fields.length) return source
  const parts: string[] = []
  let cursor = 0
  for (const { key, end } of fields.sort((a, b) => a.start - b.start)) {
    if (key.type !== 'Identifier') continue
    parts.push(source.slice(cursor, key.start), (key.name + ';').padEnd(end - key.start))
    cursor = end
  }
  return parts.join('') + source.slice(cursor)
}
