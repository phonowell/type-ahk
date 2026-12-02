import type { Expression, Script, Statement } from '../ahk.js'
import type { SourceMapping, SourcePosition } from '../diagnostic.js'
import { runtimeHelpers } from './runtime.js'

const escapes = new Map([
  ['`', '``'], ['"', '`"'], ['\n', '`n'], ['\r', '`r'], ['\t', '`t'],
  ['\b', '`b'], ['\v', '`v'], ['\f', '`f'],
])

function quote(value: string): string {
  return '"' + value.replace(/[`"\n\r\t\b\v\f]/g, (character) => escapes.get(character) ?? character) + '"'
}

function expression(node: Expression): string {
  switch (node.kind) {
    case 'name': return node.text
    case 'string': return quote(node.value)
    case 'number': return `Float(${quote(String(node.value))})`
    case 'boolean': return node.value ? 'true' : 'false'
    case 'unary': return `(${node.operator}${expression(node.operand)})`
    case 'binary': return `(${expression(node.left)} ${node.operator} ${expression(node.right)})`
    case 'call': return `${expression(node.callee)}(${node.args.map(expression).join(', ')})`
    case 'array': return `[${node.elements.map(expression).join(', ')}]`
    case 'member': return `(${expression(node.object)}).${node.property}`
    case 'indexed': return `(${expression(node.object)})[${expression(node.index)}]`
    case 'bind': return `${node.name}.Bind()`
  }
}

type WriteLine = (text: string, source?: SourcePosition) => void

function statements(nodes: readonly Statement[], depth: number, write: WriteLine): void {
  const indent = '    '.repeat(depth)
  for (const node of nodes) {
    const mapped = (text: string) => write(indent + text, node.source)
    switch (node.kind) {
      case 'declaration':
        mapped(`${node.scope} ${node.name} := ${expression(node.value)}`)
        break
      case 'assignment':
        mapped(`${node.name} := ${expression(node.value)}`)
        break
      case 'indexed-assignment':
        mapped(`${expression(node.target)} := ${expression(node.value)}`)
        break
      case 'expression':
        mapped(expression(node.expression))
        break
      case 'return':
        mapped(node.value ? `return ${expression(node.value)}` : 'return')
        break
      case 'if':
        mapped(`if ${expression(node.test)} {`)
        statements(node.then, depth + 1, write)
        if (node.otherwise) {
          write(`${indent}} else {`)
          statements(node.otherwise, depth + 1, write)
        }
        write(`${indent}}`)
        break
      case 'while':
        mapped(`while ${expression(node.test)} {`)
        statements(node.body, depth + 1, write)
        write(`${indent}}`)
        break
      case 'array-loop': {
        const { arrayName, indexName, itemName, scope } = node
        mapped(`${scope} ${arrayName} := ${expression(node.items)}`)
        write(`${indent}${scope} ${indexName} := 1`)
        write(`${indent}while (${indexName} <= ${arrayName}.Length) {`, node.source)
        write(`${indent}    ${scope} ${itemName} := ${arrayName}[${indexName}]`)
        write(`${indent}    ${indexName} += 1`)
        statements(node.body, depth + 1, write)
        write(`${indent}}`)
        break
      }
      case 'break':
      case 'continue':
        mapped(node.kind)
        break
      case 'function': {
        const parameters = [...node.parameters, '*'].join(', ')
        mapped(`${node.name}(${parameters}) {`)
        if (node.globals.length) write(`${indent}    global ${node.globals.join(', ')}`)
        statements(node.body, depth + 1, write)
        write(`${indent}}`)
        if (depth === 0) write('')
        break
      }
    }
  }
}

export function emit(script: Script, includeMap: boolean): { code: string; sourceMap?: SourceMapping[] } {
  const includes = script.includes.map((path) => `#Include "%A_ScriptDir%\\${path.replaceAll(';', '`;')}"`)
  const helpers = runtimeHelpers(script.runtime).flatMap((helper) => helper.split('\n'))
  const lines = ['#Requires AutoHotkey v2.0', ...includes, '', ...helpers]
  const sourceMap: SourceMapping[] = []
  statements(script.statements, 0, (text, source) => {
    lines.push(text)
    if (includeMap && source) sourceMap.push({ generatedLine: lines.length, ...source })
  })
  return { code: lines.join('\n').trimEnd() + '\n', ...(includeMap ? { sourceMap } : {}) }
}
