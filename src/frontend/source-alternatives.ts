import ts from 'typescript'

const limit = 32

export function sourceAlternatives(checker: ts.TypeChecker, files: readonly ts.SourceFile[]) {
  // A repeated coercion can advance a captured counter. Model its initial
  // numeric sequence within one call only. The runtime checks every candidate
  // against actual argument strings after performing all user coercions.
  const counters = new Map<ts.VariableDeclaration, number>()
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

  function recordValues(node: ts.PropertyAccessExpression): ts.Expression[] {
    if (!ts.isIdentifier(node.expression)) return []
    const parameter = checker.getSymbolAtLocation(node.expression)?.valueDeclaration
    if (!parameter || !ts.isParameter(parameter)) return []
    const callback = parameter.parent
    if (!(ts.isArrowFunction(callback) || ts.isFunctionExpression(callback)) || callback.parameters[0] !== parameter) return []
    const site = callback.parent
    if (!ts.isCallExpression(site) || site.arguments[0] !== callback || !ts.isPropertyAccessExpression(site.expression) ||
        !['forEach', 'map', 'some', 'every', 'filter', 'find'].includes(site.expression.name.text)) return []
    const receiver = site.expression.expression
    const source = ts.isIdentifier(receiver) ? checker.getSymbolAtLocation(receiver)?.valueDeclaration : receiver
    const array = source && ts.isVariableDeclaration(source) ? source.initializer : source
    if (!array || !ts.isArrayLiteralExpression(array)) return []
    const values: ts.Expression[] = []
    for (const item of array.elements) {
      if (!ts.isObjectLiteralExpression(item)) continue
      for (const field of item.properties) {
        if (ts.isPropertyAssignment(field) && (ts.isIdentifier(field.name) || ts.isStringLiteralLike(field.name)) &&
            field.name.text === node.name.text) values.push(field.initializer)
      }
      if (values.length >= limit) break
    }
    return values
  }

  function strings(node: ts.Expression, active = new Set<ts.Node>()): string[] {
    if (active.has(node) || active.size >= limit) return []
    if (ts.isStringLiteralLike(node)) return [node.text]
    // These are candidates only. The runtime still coerces and compares every
    // argument, including shadowed globals, mutable bindings and custom methods.
    if (ts.isNumericLiteral(node)) return [String(Number(node.text))]
    if (ts.isVoidExpression(node) || ts.isIdentifier(node) && node.text === 'undefined') return ['undefined']
    if (node.kind === ts.SyntaxKind.TrueKeyword || node.kind === ts.SyntaxKind.FalseKeyword ||
        node.kind === ts.SyntaxKind.NullKeyword) return [node.getText()]
    if ((ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node)) &&
        (node.operator === ts.SyntaxKind.PlusPlusToken || node.operator === ts.SyntaxKind.MinusMinusToken) &&
        ts.isIdentifier(node.operand)) {
      const variable = checker.getSymbolAtLocation(node.operand)?.valueDeclaration
      if (!variable || !ts.isVariableDeclaration(variable) || !variable.initializer ||
          !ts.isNumericLiteral(variable.initializer)) return []
      const prior = counters.get(variable) ?? Number(variable.initializer.text)
      const next = prior + (node.operator === ts.SyntaxKind.PlusPlusToken ? 1 : -1)
      counters.set(variable, next)
      return [String(ts.isPrefixUnaryExpression(node) ? next : prior)]
    }
    active.add(node)
    try {
      if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isTypeAssertionExpression(node) || ts.isNonNullExpression(node) || ts.isSatisfiesExpression(node)) return strings(node.expression, active)
      if (ts.isPropertyAccessExpression(node)) {
        const values = recordValues(node).flatMap(value => strings(value, active))
        return [...new Set(values)].slice(0, limit)
      }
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
      if (ts.isObjectLiteralExpression(node)) {
        const candidates = new Set<string>(['[object Object]'])
        for (const property of node.properties) {
          if (!property.name || !ts.isIdentifier(property.name) || property.name.text !== 'toString') continue
          const method = ts.isPropertyAssignment(property) ? property.initializer : property
          if (!(ts.isMethodDeclaration(method) || ts.isFunctionExpression(method) || ts.isArrowFunction(method)) ||
              !method.body) continue
          const body = method.body
          const result = ts.isBlock(body) ? body.statements.find(ts.isReturnStatement)?.expression : body
          if (result) for (const value of strings(result, active)) candidates.add(value)
        }
        return [...candidates].slice(0, limit)
      }
      if ((ts.isNewExpression(node) || ts.isCallExpression(node)) && ts.isIdentifier(node.expression) &&
          ['Object', 'String', 'Number', 'Boolean'].includes(node.expression.text) && node.arguments?.length === 1)
        return strings(node.arguments[0]!, active)
      if (!ts.isIdentifier(node)) return []
      const declaration = checker.getSymbolAtLocation(node)?.valueDeclaration
      if (!declaration) return []
      if (ts.isVariableDeclaration(declaration)) {
        if (declaration.initializer) return strings(declaration.initializer, active)
        if (!declaration.getSourceFile().isDeclarationFile) return ['undefined']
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
    counters.clear()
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
