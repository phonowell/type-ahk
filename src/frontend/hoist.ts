import ts from 'typescript'

export function varDeclarations(root: ts.Node): ts.Identifier[] {
  const names: ts.Identifier[] = []
  function binding(node: ts.BindingName) {
    if (ts.isIdentifier(node)) names.push(node)
    else for (const element of node.elements) if (ts.isBindingElement(element)) binding(element.name)
  }
  function visit(node: ts.Node) {
    if (ts.isFunctionLike(node) || ts.isClassLike(node)) return
    if (ts.isVariableStatement(node) && node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.DeclareKeyword)) {
      return
    }
    if (ts.isVariableDeclarationList(node) && !(node.flags & ts.NodeFlags.BlockScoped)) {
      for (const declaration of node.declarations) binding(declaration.name)
    }
    ts.forEachChild(node, visit)
  }
  visit(root)
  return names
}
