import ts from 'typescript'

export function bindingIdentifiers(node: ts.BindingName): ts.Identifier[] {
  if (ts.isIdentifier(node)) return [node]
  return node.elements.flatMap((element) => ts.isBindingElement(element) ? bindingIdentifiers(element.name) : [])
}

export function varDeclarations(root: ts.Node): ts.Identifier[] {
  const names: ts.Identifier[] = []
  function visit(node: ts.Node) {
    if (ts.isFunctionLike(node) || ts.isClassLike(node)) return
    if (ts.isVariableStatement(node) && node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.DeclareKeyword)) {
      return
    }
    if (ts.isVariableDeclarationList(node) && !(node.flags & ts.NodeFlags.BlockScoped)) {
      for (const declaration of node.declarations) names.push(...bindingIdentifiers(declaration.name))
    }
    ts.forEachChild(node, visit)
  }
  visit(root)
  return names
}
