import { parse, type Node, type AssignmentPattern, type AwaitExpression, type NewExpression, type Identifier } from 'acorn'
import ts from 'typescript'
import type { JavaScriptSourceType } from './javascript-grammar.js'

// Retry only rejected JS. Acorn identifies where the TS parser needs explicit
// grouping. Restore offsets before binding so diagnostics and function source
// continue to refer to the unmodified JavaScript.
export function retryJavaScript(file: ts.SourceFile, options: ts.ScriptTarget | ts.CreateSourceFileOptions,
  sourceType: JavaScriptSourceType): ts.SourceFile {
  const errors = (source: ts.SourceFile) =>
    (source as ts.SourceFile & { parseDiagnostics?: readonly ts.Diagnostic[] }).parseDiagnostics?.length
  if (!errors(file)) return file
  let tree: Node
  try {
    // A JS entry may have a typed host prelude. Mask only its annotations
    // for Acorn. TypeScript still sees and binds the original annotations.
    const tokens = file.text.split('')
    function mask(node: ts.Node): void {
      if ((ts.isVariableDeclaration(node) || ts.isParameter(node)) && node.type) {
        const colon = node.getChildren(file).find(child => child.kind === ts.SyntaxKind.ColonToken)
        if (colon) tokens.fill(' ', colon.getStart(file), node.type.end)
      }
      ts.forEachChild(node, mask)
    }
    mask(file)
    tree = parse(tokens.join(''), { ecmaVersion: 'latest', sourceType, allowImportExportEverywhere: true })
  } catch (error) {
    if (error instanceof SyntaxError) return file
    throw error
  }
  const insertions = new Map<number, string>()
  const identifiers = new Set<number>()
  function group(node: Node) {
    insertions.set(node.start, (insertions.get(node.start) ?? '') + '(')
    insertions.set(node.end, ')' + (insertions.get(node.end) ?? ''))
  }
  const pending = [tree]
  while (pending.length) {
    const node = pending.pop()!
    if (node.type === 'AssignmentPattern') {
      const { right } = node as AssignmentPattern
      if (right.type === 'BinaryExpression' && right.operator === 'in') group(right)
    } else if (node.type === 'AwaitExpression') {
      const { argument } = node as AwaitExpression
      if (argument.type === 'ObjectExpression') group(argument)
    } else if (node.type === 'NewExpression') {
      const { callee } = node as NewExpression
      if (callee.type === 'MetaProperty') group(callee)
    } else if (node.type === 'Identifier' && (node as Identifier).name === 'await' &&
        file.text.slice(node.start, node.end) === 'await') identifiers.add(node.start)
    for (const child of Object.values(node)) {
      if (Array.isArray(child)) {
        for (const item of child) if (item?.type) pending.push(item)
      } else if (child?.type) pending.push(child)
    }
  }
  if (!insertions.size && !identifiers.size) return file
  const chars = file.text.split('')
  for (const pos of identifiers) chars[pos] = '$'
  const offsets: number[] = []
  let text = ''
  for (let i = 0; i <= chars.length; i++) {
    const part = (insertions.get(i) ?? '') + (chars[i] ?? '')
    for (let j = 0; j < part.length; j++) offsets.push(i)
    text += part
  }
  offsets.push(file.text.length)
  const source = ts.createSourceFile(file.fileName, text, options, true)
  if (errors(source)) return file
  const restore = (range: ts.TextRange) => {
    range.pos = offsets[range.pos]!
    range.end = offsets[range.end]!
  }
  function visit(node: ts.Node): void {
    if (ts.isIdentifier(node) && identifiers.has(offsets[node.getStart(source)]!))
      Object.assign(node, { escapedText: 'await' })
    ts.forEachChild(node, visit, nodes => { nodes.forEach(visit); restore(nodes) })
    restore(node)
  }
  visit(source)
  source.text = file.text
  return source
}
