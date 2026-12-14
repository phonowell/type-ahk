import { normalize } from 'node:path'
import ts from 'typescript'
import { CompileError } from '../diagnostic.js'
import type { Diagnostic } from '../diagnostic.js'

const generatedOrigins = new WeakMap<ts.SourceFile, ts.Node>()

export function setGeneratedOrigin(file: ts.SourceFile, origin: ts.Node): void {
  generatedOrigins.set(file, origin)
}

function location(file: ts.SourceFile, position: number) {
  const { line, character } = file.getLineAndCharacterOfPosition(position)
  return { file: normalize(file.fileName), line: line + 1, column: character + 1 }
}

export function sourcePosition(node: ts.Node) {
  const file = node.getSourceFile()
  const origin = generatedOrigins.get(file)
  if (origin) {
    const source = origin.getSourceFile()
    return location(source, origin.getStart(source))
  }
  return location(file, node.getStart(file))
}

export function fromTypeScript(diagnostic: ts.Diagnostic): Diagnostic {
  const { file, start } = diagnostic
  return {
    code: `TS${diagnostic.code}`,
    message: ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'),
    ...(file && start !== undefined ? location(file, start) : {}),
    ...(file && start === undefined ? { file: normalize(file.fileName) } : {}),
  }
}

export function fail(node: ts.Node, message: string, code = 'AHK1001'): never {
  throw new CompileError({ code, message, ...sourcePosition(node) })
}

export function unsupported(node: ts.Node): never {
  return fail(node, `Unsupported TypeScript syntax (${ts.SyntaxKind[node.kind]}).`)
}
