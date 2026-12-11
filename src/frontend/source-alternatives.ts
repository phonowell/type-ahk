import ts from 'typescript'

const limit = 24

export function sourceAlternatives(checker: ts.TypeChecker, files: readonly ts.SourceFile[]) {
  let calls: Map<ts.Symbol, ts.CallExpression[]> | undefined

  function argumentsTo(owner: ts.FunctionDeclaration, index: number): ts.Expression[] {
    if (!owner.name) return []
    const binding = checker.getSymbolAtLocation(owner.name)
    if (!binding) return []
    if (!calls) {
      calls = new Map()
      for (const file of files) ts.forEachChild(file, collect)
    }
    return (calls.get(binding) ?? []).flatMap(call => call.arguments[index] ? [call.arguments[index]] : [])
  }

  function collect(node: ts.Node): void {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const binding = checker.getSymbolAtLocation(node.expression)
      if (binding?.valueDeclaration && ts.isFunctionDeclaration(binding.valueDeclaration)) {
        const sites = calls!.get(binding) ?? []
        if (sites.length < limit) sites.push(node)
        calls!.set(binding, sites)
      }
    }
    ts.forEachChild(node, collect)
  }

  function strings(node: ts.Expression, active = new Set<ts.Node>()): string[] {
    if (active.has(node) || active.size >= limit) return []
    if (ts.isStringLiteralLike(node)) return [node.text]
    active.add(node)
    try {
      if (ts.isParenthesizedExpression(node)) return strings(node.expression, active)
      if (ts.isConditionalExpression(node)) {
        return [...new Set([...strings(node.whenTrue, active), ...strings(node.whenFalse, active)])].slice(0, limit)
      }
      if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
        return append(strings(node.left, active), strings(node.right, active))
      }
      if (ts.isTemplateExpression(node)) {
        return node.templateSpans.reduce((parts, span) =>
          append(parts, strings(span.expression, active).map(value => value + span.literal.text)), [node.head.text])
      }
      if (!ts.isIdentifier(node)) return []
      const declaration = checker.getSymbolAtLocation(node)?.valueDeclaration
      if (!declaration) return []
      if (ts.isVariableDeclaration(declaration) && declaration.initializer && declaration.parent.flags & ts.NodeFlags.Const) {
        return strings(declaration.initializer, active)
      }
      if (ts.isParameter(declaration) && !declaration.dotDotDotToken && ts.isFunctionDeclaration(declaration.parent)) {
        const index = declaration.parent.parameters.indexOf(declaration)
        const candidates = new Set<string>()
        for (const expression of argumentsTo(declaration.parent, index)) {
          for (const value of strings(expression, active)) candidates.add(value)
          if (candidates.size >= limit) break
        }
        return [...candidates].slice(0, limit)
      }
      const valueType = checker.getTypeAtLocation(node)
      const alternatives = valueType.isUnion() ? valueType.types : [valueType]
      return alternatives.flatMap(type => type.isStringLiteral() ? [type.value] : []).slice(0, limit)
    } finally {
      active.delete(node)
    }
  }

  return (list: readonly ts.Expression[]): string[][] => {
    let candidates: string[][] = [[]]
    for (const expression of list) {
      const values = strings(expression)
      candidates = candidates.flatMap(leading => values.map(value => [...leading, value])).slice(0, limit)
      if (!candidates.length) break
    }
    return candidates
  }
}

function append(left: readonly string[], right: readonly string[]): string[] {
  return [...new Set(left.flatMap(first => right.map(second => first + second)))].slice(0, limit)
}
