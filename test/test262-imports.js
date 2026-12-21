import ts from 'typescript'

// preProcessFile misses namespace re-exports. The JS parser sees both static
// requests and dynamic imports, including those nested in template expressions.
export function moduleRequests(file, text) {
  const specifiers = new Set()
  let computed = false
  if (/\b(?:import|export)\b/u.test(text)) {
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, false, ts.ScriptKind.JS)
    function visit(node) {
      if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier &&
          ts.isStringLiteralLike(node.moduleSpecifier)) specifiers.add(node.moduleSpecifier.text)
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'eval' &&
          node.arguments.length === 1 && ts.isStringLiteralLike(node.arguments[0]) && node.arguments[0].text.includes('import')) {
        visit(ts.createSourceFile(file, node.arguments[0].text, ts.ScriptTarget.Latest, false, ts.ScriptKind.JS))
      }
      if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
        const arg = node.arguments[0]
        if (arg && ts.isStringLiteralLike(arg)) specifiers.add(arg.text)
        else computed = true
      }
      ts.forEachChild(node, visit)
    }
    visit(source)
  }
  return { specifiers, computed }
}
