import { normalize } from 'node:path'
import ts from 'typescript'
import { CompileError } from '../diagnostic.js'
import type { Diagnostic } from '../diagnostic.js'

function location(file: ts.SourceFile, position: number) {
  const { line, character } = file.getLineAndCharacterOfPosition(position)
  return { file: normalize(file.fileName), line: line + 1, column: character + 1 }
}

export function fromTypeScript(diagnostic: ts.Diagnostic): Diagnostic {
  const { file, start } = diagnostic
  return {
    code: `TS${diagnostic.code}`,
    message: ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'),
    ...(file && start !== undefined ? location(file, start) : {}),
  }
}

export function fail(node: ts.Node, message: string, code = 'AHK1001'): never {
  const file = node.getSourceFile()
  throw new CompileError({ code, message, ...location(file, node.getStart(file)) })
}

export function unsupported(node: ts.Node): never {
  return fail(node, `Unsupported TypeScript syntax (${ts.SyntaxKind[node.kind]}).`)
}
