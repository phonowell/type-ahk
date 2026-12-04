import ts from 'typescript'
import { resolvedSymbol } from './bindings.js'
import { fail } from './diagnostic.js'

export interface JavaScriptImport {
  path: string
  exportedName: string
  alias: string
  source: ts.StringLiteral
}

export type BundleJavaScript = (imports: readonly JavaScriptImport[]) => string

export class JavaScriptImports {
  readonly entries: JavaScriptImport[] = []
  readonly functions = new Map<ts.Symbol, string>()
  private readonly exports = new Map<string, string>()

  constructor(private readonly checker: ts.TypeChecker) {}

  add(statement: ts.ImportDeclaration | ts.ExportDeclaration, source: ts.StringLiteral, path: string): void {
    if (!ts.isImportDeclaration(statement) || !statement.importClause ||
        (statement.importClause.namedBindings && !ts.isNamedImports(statement.importClause.namedBindings))) {
      return fail(source, 'Use static named or default imports for JavaScript package functions.')
    }
    const { name, namedBindings } = statement.importClause
    if (name) this.addFunction(name, 'default', source, path)
    if (namedBindings && ts.isNamedImports(namedBindings)) {
      for (const member of namedBindings.elements) {
        if (!member.isTypeOnly) this.addFunction(member.name, (member.propertyName ?? member.name).text, source, path)
      }
    }
  }

  private addFunction(local: ts.Identifier, exportedName: string, source: ts.StringLiteral, path: string): void {
    if (!this.checker.getTypeAtLocation(local).getCallSignatures().length) {
      return fail(local, 'Only callable JavaScript package exports can cross the synchronous bridge.')
    }
    const key = JSON.stringify([path, exportedName])
    let alias = this.exports.get(key)
    if (!alias) {
      alias = `ts_runtime_jsExport${this.entries.length}`
      this.entries.push({ path, exportedName, alias, source })
      this.exports.set(key, alias)
    }
    this.functions.set(resolvedSymbol(this.checker, local), alias)
  }
}
