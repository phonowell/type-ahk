import type { Expression, Script, Statement } from '../ahk.js'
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

function statements(nodes: readonly Statement[], depth: number): string[] {
  const indent = '    '.repeat(depth)
  const lines: string[] = []
  for (const node of nodes) {
    switch (node.kind) {
      case 'declaration':
        lines.push(`${indent}${node.scope} ${node.name} := ${expression(node.value)}`)
        break
      case 'assignment':
        lines.push(`${indent}${node.name} := ${expression(node.value)}`)
        break
      case 'indexed-assignment':
        lines.push(`${indent}${expression(node.target)} := ${expression(node.value)}`)
        break
      case 'expression':
        lines.push(indent + expression(node.expression))
        break
      case 'return':
        lines.push(node.value ? `${indent}return ${expression(node.value)}` : `${indent}return`)
        break
      case 'if':
        lines.push(`${indent}if ${expression(node.test)} {`, ...statements(node.then, depth + 1))
        if (node.otherwise) {
          lines.push(`${indent}} else {`, ...statements(node.otherwise, depth + 1))
        }
        lines.push(`${indent}}`)
        break
      case 'function': {
        const parameters = [...node.parameters, '*'].join(', ')
        lines.push(`${indent}${node.name}(${parameters}) {`)
        if (node.globals.length) lines.push(`${indent}    global ${node.globals.join(', ')}`)
        lines.push(...statements(node.body, depth + 1), `${indent}}`)
        if (depth === 0) lines.push('')
        break
      }
    }
  }
  return lines
}

export function emit(script: Script): string {
  const includes = script.includes.map((path) => `#Include "%A_ScriptDir%\\${path.replaceAll(';', '`;')}"`)
  const lines = ['#Requires AutoHotkey v2.0', ...includes, '', ...runtimeHelpers(script.runtime), ...statements(script.statements, 0)]
  return lines.join('\n').trimEnd() + '\n'
}
