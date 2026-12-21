import type { Expression, FunctionDeclaration, Script, Statement } from '../ahk.js'
import type { SourceMapping, SourcePosition } from '../diagnostic.js'
import { resolveRuntime, runtimeHelpers } from './runtime.js'
import { encodeNumericFunction, numericKernelRuntime, numericViewRuntime } from './native-numbers.js'

const escapes = new Map([
  ['`', '``'], ['"', '`"'], [';', '`;'], ['\n', '`n'], ['\r', '`r'], ['\t', '`t'],
  ['\b', '`b'], ['\v', '`v'], ['\f', '`f'],
])

function quote(value: string): string {
  return '"' + value.replace(/[`";\n\r\t\b\v\f]/g, (character) => escapes.get(character) ?? character) + '"'
}

function stringExpression(value: string): string {
  const exceptional = /[\u0000\p{Surrogate}]/gu
  const parts: string[] = []
  let start = 0
  for (const { 0: unit, index } of value.matchAll(exceptional)) {
    if (index > start) parts.push(quote(value.slice(start, index)))
    parts.push('Chr(' + unit.charCodeAt(0) + ')')
    start = index + 1
  }
  if (!parts.length) return quote(value)
  if (start < value.length) parts.push(quote(value.slice(start)))
  return parts.length === 1 ? parts[0]! : '(' + parts.join(' . ') + ')'
}

function numberExpression(value: number): string {
  if (Number.isInteger(value) && Math.abs(value) <= 0x7fffffff && !Object.is(value, -0)) return `${value}.0`
  return `Float(${quote(String(value))})`
}

const indentation = (depth: number) => '    '.repeat(depth)

function collection(open: string, entries: readonly string[], close: string, depth: number): string {
  const joined = entries.join(', ')
  if (!joined.includes('\n') && joined.length + open.length + close.length + depth * 4 <= 92) {
    return open + joined + close
  }
  const inner = indentation(depth + 1)
  return `${open}\n${inner}${entries.join(',\n' + inner)}\n${indentation(depth)}${close}`
}

function expression(node: Expression, depth: number, recordConstructor: string): string {
  const render = (child: Expression) => expression(child, depth, recordConstructor)
  const nested = (child: Expression) => expression(child, depth + 1, recordConstructor)
  switch (node.kind) {
    case 'name': return node.text
    case 'string': return stringExpression(node.value)
    case 'number': return numberExpression(node.value)
    case 'boolean': return node.value ? 'true' : 'false'
    case 'unary': return `(${node.operator}${render(node.operand)})`
    case 'binary': return `(${render(node.left)} ${node.operator} ${render(node.right)})`
    case 'conditional': return `(${render(node.test)} ? ${render(node.yes)} : ${render(node.no)})`
    case 'sequence': return `(${render(node.first)}, ${render(node.last)})`
    case 'assign-value': return `(${node.name} ${node.operator ?? ':'}= ${render(node.value)})`
    case 'indexed-write': return `(${render(node.target)} := ${render(node.value)})`
    case 'member-write': return `(${render(node.target)} := ${render(node.value)})`
    case 'call': return `${render(node.callee)}(${node.args.map(render).join(', ')})`
    case 'group': return `(${render(node.value)})`
    case 'spread': return `${render(node.value)}*`
    case 'array': return collection('[', node.elements.map(nested), ']', depth)
    case 'record': return collection(recordConstructor + '(', node.fields.map(({ key, value }) =>
      `${stringExpression(key)}, ${nested(value)}`), ')', depth)
    case 'member': {
      const object = node.object.kind === 'name' ? node.object.text : `(${render(node.object)})`
      return `${object}.${node.property}`
    }
    case 'indexed': return `(${render(node.object)})[${render(node.index)}]`
    case 'bind': return `${node.name}.Bind()`
  }
}

type WriteLine = ((text: string, source?: SourcePosition) => void) & {
  recordConstructor: string; arrayLike: boolean; nativeUsed: boolean; nativeViewUsed: boolean
}

function functionHeader(node: FunctionDeclaration): string {
  const parameters = [...node.parameters.map((parameter) =>
    parameter.name + (parameter.optional ? ' := unset' : '')), node.rest ? node.rest + '*' : '*'].join(', ')
  return `${node.name}(${parameters})`
}

function functionBody(node: FunctionDeclaration, depth: number, write: WriteLine): void {
  if (node.globals.length) write(`${indentation(depth)}global ${node.globals.join(', ')}`)
  const kernel = node.nativeNumbers
  const code = kernel && encodeNumericFunction(kernel)
  if (kernel && code) {
    write.nativeUsed = true
    const indent = indentation(depth)
    const source = node.source
    const { entryBinding, frameBinding, slots } = kernel
    const checks: string[] = []
    const inputs: string[] = []
    const views: string[] = []
    for (const [index, parameter] of kernel.parameters.entries()) {
      const name = node.parameters[index]!.name
      if (node.parameters[index]!.optional) checks.push('IsSet(' + name + ')')
      if (parameter.kind === 'bytes') {
        write.nativeViewUsed = true
        checks.push('Type(' + name + ') == "ts_runtime_Uint8Array"')
        views.push('ts_runtime_nativeNumberView(' + frameBinding + ', ' + (parameter.index * 8) + ', ' + name + ')')
      } else {
        checks.push(name + ' is Float')
        inputs.push('    NumPut("Double", ' + name + ', ' + frameBinding + ', ' + (parameter.index * 8) + ')')
      }
    }
    write(indent + 'static ' + entryBinding + ' := ts_runtime_nativeNumberEntry(' + quote(code) + ')', source)
    write(indent + 'if (' + [entryBinding, ...checks].join(' && ') + ') {', source)
    write(indent + '    local ' + frameBinding + ' := Buffer(' + (slots * 8) + ', 0)', source)
    for (const input of inputs) write(indent + input, source)
    const invoke = 'DllCall(' + entryBinding + ', "Ptr", ' + frameBinding + ', "Int")'
    write(indent + '    if (' + [...views, invoke].join(' && ') + ')', source)
    write(indent + '        return NumGet(' + frameBinding + ', 0, "Double")', source)
    write(indent + '}', source)
  }
  statements(node.body, depth, write)
}

function statements(nodes: readonly Statement[], depth: number, write: WriteLine): void {
  const indent = indentation(depth)
  const render = (node: Expression) => expression(node, depth, write.recordConstructor)
  for (const node of nodes) {
    const mapped = (text: string) => write(indent + text, node.source)
    switch (node.kind) {
      case 'declaration':
        mapped(`${node.scope} ${node.name}${node.value ? ' := ' + render(node.value) : ''}`)
        break
      case 'assignment':
        mapped(`${node.name} ${node.operator ?? ':'}= ${render(node.value)}`)
        break
      case 'indexed-assignment':
      case 'member-assignment':
        mapped(`${render(node.target)} := ${render(node.value)}`)
        break
      case 'expression':
        mapped(render(node.expression))
        break
      case 'return':
        mapped(node.value ? `return ${render(node.value)}` : 'return')
        break
      case 'if':
        mapped(`if ${render(node.test)} {`)
        statements(node.then, depth + 1, write)
        if (node.otherwise) {
          write(`${indent}} else {`)
          statements(node.otherwise, depth + 1, write)
        }
        write(`${indent}}`)
        break
      case 'while':
        mapped(`while ${render(node.test)} {`)
        statements(node.body, depth + 1, write)
        write(`${indent}}`)
        break
      case 'counted-loop':
      case 'once':
        mapped(`Loop ${node.kind === 'once' ? 1 : node.count} {`)
        statements(node.body, depth + 1, write)
        write(`${indent}}`)
        break
      case 'try':
        mapped('try {')
        statements(node.body, depth + 1, write)
        if (node.catch) {
          write(`${indent}} catch Any${node.catch.binding ? ' as ' + node.catch.binding : ''} {`)
          statements(node.catch.body, depth + 1, write)
        }
        if (node.finally) {
          write(`${indent}} finally {`)
          statements(node.finally, depth + 1, write)
        }
        write(`${indent}}`)
        break
      case 'throw':
        mapped(`throw ${render(node.value)}`)
        break
      case 'array-loop': {
        const { valueName, itemName, scope, array } = node
        let value = valueName
        if (array && write.arrayLike) {
          const { sourceName, slotName } = array
          mapped(`${scope} ${sourceName} := ${render(node.items)}`)
          mapped(`for ${slotName}, ${valueName} in ${sourceName} {`)
          // An earlier iteration can create a descriptor. Check the live array at each slot.
          const plain = `IsSet(${valueName}) && !ObjHasOwnProp(${sourceName}, "ts_runtime_arrayPropertyState")`
          value = `(${plain} ? ${valueName} : ts_runtime_arrayLikeGet(${sourceName}, ${slotName} - 1))`
        } else {
          mapped(`for ${valueName} in ${render(node.items)} {`)
          if (array) value = `${valueName} ?? ${render(array.missing)}`
        }
        write(`${indent}    ${scope} ${itemName} := ${value}`)
        statements(node.body, depth + 1, write)
        write(`${indent}}`)
        break
      }
      case 'break':
      case 'continue':
        mapped(node.depth && node.depth > 1 ? `${node.kind} ${node.depth}` : node.kind)
        break
      case 'function': {
        mapped(`${functionHeader(node)} {`)
        functionBody(node, depth + 1, write)
        write(`${indent}}`)
        if (depth === 0) write('')
        break
      }
      case 'class': {
        const memberIndent = indentation(depth + 1)
        const accessorIndent = indentation(depth + 2)
        mapped(`class ${node.name}${node.base ? ' extends ' + node.base : ''} {`)
        for (const member of node.members) {
          const prefix = memberIndent + (member.static ? 'static ' : '')
          if (member.kind === 'method') {
            write(prefix + functionHeader(member.method) + ' {', member.method.source)
            functionBody(member.method, depth + 2, write)
          } else {
            write(prefix + member.name + ' {')
            for (const kind of ['get', 'set'] as const) {
              const accessor = member[kind]
              if (!accessor) continue
              write(accessorIndent + kind + ' {', accessor.source)
              if (kind === 'set' && accessor.parameters[0]) {
                write(indentation(depth + 3) + accessor.parameters[0].name + ' := value')
              }
              functionBody(accessor, depth + 3, write)
              write(accessorIndent + '}')
            }
          }
          write(memberIndent + '}')
        }
        write(indent + '}')
        break
      }
    }
  }
}

export function emit(script: Script, includeMap: boolean): { code: string; sourceMap?: SourceMapping[] } {
  const includes = script.includes.map((path) => `#Include "%A_ScriptDir%\\${path.replaceAll(';', '`;')}"`)
  const classKeys = [...script.classKeys].flatMap(([key, value]) => [stringExpression(key), stringExpression(value)])
  const classKeyTable = 'ts_runtime_classKeys() {\n' +
    '    return ' + collection('Map(', classKeys, ')', 1) + '\n}'
  const runtime = resolveRuntime(script.runtime)
  const helpers = runtimeHelpers(runtime, classKeyTable).flatMap((helper) => helper.split('\n'))
  const lines = ['#Requires AutoHotkey v2.0', ...includes, ...(script.runtime.has('scriptGlobal') ? ['ListLines false'] : []), '', ...helpers]
  const sourceMap: SourceMapping[] = []
  const write = (text: string, source?: SourcePosition) => {
    for (const line of text.split('\n')) {
      lines.push(line)
      if (includeMap && source) sourceMap.push({ generatedLine: lines.length, ...source })
    }
  }
  const ordered = runtime.has('recordMap') || runtime.has('recordKeys') || runtime.has('recordSpread')
  const writer = Object.assign(write, {
    recordConstructor: ordered ? 'ts_runtime_RecordMap' : 'Map',
    arrayLike: runtime.has('arrayLike'),
    nativeUsed: false, nativeViewUsed: false,
  })
  statements(script.statements, 0, writer)
  if (runtime.has('weakReferences')) {
    lines.push('ts_runtime_completeWeakJob()', 'ts_runtime_asyncQueue(, ts_runtime_completeWeakJob)')
  } else if (runtime.has('async')) lines.push('ts_runtime_asyncQueue()')
  if (writer.nativeUsed) lines.push('', numericKernelRuntime)
  if (writer.nativeViewUsed) lines.push('', numericViewRuntime)
  return { code: lines.join('\n').trimEnd() + '\n', ...(includeMap ? { sourceMap } : {}) }
}
