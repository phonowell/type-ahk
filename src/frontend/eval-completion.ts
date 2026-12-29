import type { ModuleDeclaration, Statement } from 'acorn'

type EvalStatement = Statement | ModuleDeclaration

export function evalCompletion(source: string, statements: readonly EvalStatement[], completion: string,
  sloppyIndirect: boolean): string | undefined {
  let savedCount = 0
  const reset = `${completion} = void 0;\n`

  function replace(start: number, end: number, children: readonly EvalStatement[]): string | undefined {
    const fragments: string[] = []
    for (const child of children) {
      const lowered = render(child)
      if (lowered === undefined) return
      fragments.push(source.slice(start, child.start), lowered)
      start = child.end
    }
    fragments.push(source.slice(start, end))
    return fragments.join('')
  }

  function render(statement: EvalStatement, labels = ''): string | undefined {
    // Only declarations in this evaluation need a shared global environment.
    // This walk descends through blocks and control flow, never function bodies.
    if (sloppyIndirect) {
      const declaration = statement.type === 'ForStatement' ? statement.init
        : statement.type === 'ForInStatement' || statement.type === 'ForOfStatement' ? statement.left : statement
      if (declaration?.type === 'VariableDeclaration' && declaration.kind === 'var' ||
          statement.type === 'FunctionDeclaration') return
    }
    const { start, end } = statement
    switch (statement.type) {
      case 'ExpressionStatement':
        return `${labels}${completion} = (${source.slice(statement.expression.start, statement.expression.end)});`
      case 'LabeledStatement':
        return render(statement.body, labels + source.slice(start, statement.body.start))
      case 'BlockStatement': {
        const body = replace(start, end, statement.body)
        return body === undefined ? undefined : labels + body
      }
      case 'IfStatement':
      case 'ForStatement':
      case 'ForInStatement':
      case 'ForOfStatement':
      case 'WhileStatement':
      case 'DoWhileStatement':
      case 'SwitchStatement': {
        const children = statement.type === 'IfStatement'
          ? [statement.consequent, ...(statement.alternate ? [statement.alternate] : [])]
          : statement.type === 'SwitchStatement' ? statement.cases.flatMap(clause => clause.consequent) : [statement.body]
        const body = replace(start, end, children)
        return body === undefined ? undefined : `{\n${reset}${labels}${body}\n}`
      }
      case 'TryStatement': {
        const body = render(statement.block)
        if (body === undefined) return
        let after = statement.block.end
        let result = `{\n${reset}${labels}${source.slice(start, statement.block.start)}${body}`
        if (statement.handler) {
          const block = statement.handler.body
          const caught = replace(block.start + 1, block.end - 1, block.body)
          if (caught === undefined) return
          result += `${source.slice(after, block.start + 1)}\n${reset}${caught}\n}`
          after = block.end
        }
        if (statement.finalizer) {
          const block = statement.finalizer
          const cleanup = replace(block.start + 1, block.end - 1, block.body)
          if (cleanup === undefined) return
          const saved = `${completion}Saved${++savedCount}`
          result += `${source.slice(after, block.start + 1)}\nconst ${saved} = ${completion};\n${reset}${cleanup}\n${completion} = ${saved};\n}`
          after = block.end
        }
        return `${result}${source.slice(after, end)}\n}`
      }
      case 'EmptyStatement':
      case 'VariableDeclaration':
      case 'FunctionDeclaration':
      case 'ClassDeclaration':
      case 'BreakStatement':
      case 'ContinueStatement':
      case 'ThrowStatement':
        return labels + source.slice(start, end)
      case 'ReturnStatement':
        throw new SyntaxError('Illegal return statement in eval source')
    }
  }

  return replace(0, source.length, statements)
}
