import ts from 'typescript'
import { fail } from './diagnostic.js'

export function labeledIteration(node: ts.LabeledStatement): ts.IterationStatement | undefined {
  let body = node.statement
  while (ts.isLabeledStatement(body)) body = body.statement
  return ts.isIterationStatement(body, false) ? body : undefined
}

export function jumpDestination(node: ts.BreakOrContinueStatement): { target: ts.Statement; depth: number } {
  const label = node.label?.text
  const isBreak = ts.isBreakStatement(node)
  let depth = 0
  let iterationDepth = 0
  for (let parent = node.parent; parent && !ts.isFunctionLike(parent); parent = parent.parent) {
    if (ts.isIterationStatement(parent, false)) {
      ++depth
      if (!label) return { target: parent, depth }
      iterationDepth = depth
    } else if (ts.isSwitchStatement(parent)) {
      ++depth
      if (!label && isBreak) return { target: parent, depth }
    } else if (ts.isLabeledStatement(parent)) {
      const iteration = labeledIteration(parent)
      if (!iteration) ++depth
      if (label === parent.label.text) return iteration
        ? { target: iteration, depth: iterationDepth } : { target: parent, depth }
    }
  }
  return fail(node, 'Jump target could not be resolved.')
}
