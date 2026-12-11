import { parse } from 'acorn'
import type { Diagnostic } from '../diagnostic.js'

export type JavaScriptSourceType = 'script' | 'module'

export function javaScriptGrammar(file: string, source: string, sourceType: JavaScriptSourceType): Diagnostic | undefined {
  try {
    parse(source, { ecmaVersion: 'latest', sourceType, locations: true })
  } catch (error) {
    if (!(error instanceof SyntaxError) || !('loc' in error)) throw error
    const { line, column } = error.loc as { line: number; column: number }
    return { code: 'AHK1010', file, line, column: column + 1, message: error.message.replace(/ \(\d+:\d+\)$/, '') }
  }
}
