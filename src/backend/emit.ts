import { safeIntegerKey } from './keyed-runtime.js'
import type { Expression, FunctionDeclaration, Script, Statement } from '../ahk.js'
import type { SourceMapping, SourcePosition } from '../diagnostic.js'
import { linkProgram, renderHelper } from './runtime-linker.js'
import { capabilities } from './runtime.js'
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
    case 'map-integer-read':
      return `((${node.slot} := ${node.receiver}.Lookup.Get(${node.key}, false)) ? ${node.slot}[3] : ts_runtime_undefined())`
    case 'bind': return `${node.name}.Bind()`
  }
}

type WriteLine = ((text: string, source?: SourcePosition) => void) & {
  regions: FunctionDeclaration[]; recordConstructor: string; closedCollections: boolean; arrayLike: boolean; nativeUsed: boolean; nativeViewUsed: boolean
}

function functionHeader(node: FunctionDeclaration): string {
  const parameters = [...node.parameters.map((parameter) =>
    parameter.name + (parameter.optional ? ' := unset' : '')), node.rest ? node.rest + '*' : '*'].join(', ')
  return `${node.name}(${parameters})`
}

function arrayBody(kernel: NonNullable<FunctionDeclaration['arrayKernel']>, depth: number,
  write: WriteLine, source?: SourcePosition, prefix?: number): void {
  const { method, inputs, value } = kernel
  const item = inputs.at(-1)!
  const line = (text: string) => write(indentation(depth) + text, source)
  const render = (node: Expression) => expression(node, depth + 1, write.recordConstructor)
  const operation = render(kernel.fallback ?? value)
  const predicate = (code: string) => value.kind === 'binary' && ['==', '<', '>', '<=', '>='].includes(value.operator)
    ? code : `ts_runtime_truthy(${code})`
  if (!prefix) {
    line('items := ts_runtime_arrayLike(items)')
    line('length := ts_runtime_arrayLikeLength(items)')
    if (method !== 'reduce') {
      line(`result := ts_runtime_arraySpeciesCreate(items, ${method === 'map' ? 'length' : '0'}, &fresh)`)
      line('direct := fresh && length <= 16777216')
      if (method === 'filter') line('next := 0')
    }
  }

  // Pure numeric iteration stops before the first observable read. After
  // truncation a prototype may still supply elements beyond the new end.
  line('plain := Type(items) == "Array"')
  const guards = ['plain', '!ObjHasOwnProp(items, "ts_runtime_arrayPropertyState")']
  if (!prefix) guards.push('length == items.Length')
  if (method !== 'reduce') guards.unshift('direct')
  // A nonzero literal divisor and a guarded Float input satisfy the same
  // preconditions as the x64 branch of ts_runtime_numberRemainder.
  let needsX64 = false
  const specialize = (node: Expression): Expression => {
    if (node.kind === 'binary') return { ...node, left: specialize(node.left), right: specialize(node.right) }
    if (node.kind === 'group') return { ...node, value: specialize(node.value) }
    if (node.kind !== 'call' || node.callee.kind !== 'name' ||
        node.callee.text !== 'ts_runtime_numberRemainder') return node
    const [left, right] = node.args
    if (left?.kind !== 'name' || left.text !== item || right?.kind !== 'number' || right.value === 0) return node
    needsX64 = true
    return { ...node, callee: { kind: 'name', text: 'Mod' } }
  }
  const fast = render(specialize(value))
  if (needsX64) guards.push('A_PtrSize == 8')
  line('offset := ' + (prefix ?? 0))
  line(`if ${guards.join(' && ')} {`)
  line('    skipHoles := !ObjHasOwnProp(items, "ts_runtime_prototypeOverride") && !ts_runtime_arrayHasIndexedPrototype()')
  line(prefix ? `    offset := skipHoles ? length : Min(length, Max(items.Length, ${prefix}))` : '    offset := length')
  line(`    for slot, ${item} in items {`)
  if (prefix) {
    line(`        if slot <= ${prefix}`)
    line('            continue')
    line('        if slot > length')
    line('            break')
  }
  line(`        if !IsSet(${item}) || !(${item} is Float) {`)
  line(`            if !IsSet(${item}) && skipHoles`)
  line('                continue')
  line('            offset := slot - 1')
  line('            break')
  line('        }')
  if (method === 'reduce') line(`        ${inputs[0]} := ${fast}`)
  else if (method === 'map') line(`        result[slot] := ${fast}`)
  else {
    line(`        if ${predicate(fast)}`)
    line(`            result.Push(${item})`)
  }
  line('    }')
  line('}')
  line('Loop length - offset {')
  line('    position := offset + A_Index - 1')
  line('    if plain && position < items.Length && items.Has(position + 1) && !ObjHasOwnProp(items, "ts_runtime_arrayPropertyState")')
  line(`        ${item} := items[position + 1]`)
  line(`    else if !ts_runtime_arrayLikeReadPresent(items, position, &${item})`)
  line('        continue')
  if (method === 'reduce') line(`    ${inputs[0]} := ${operation}`)
  else if (method === 'map') {
    line(`    mapped := ${operation}`)
    line('    if direct')
    line('        result[position + 1] := mapped')
    line('    else')
    line('        ts_runtime_arrayDefineElement(result, position, mapped)')
  } else {
    line(`    if ${predicate(operation)} {`)
    line('        if direct')
    line(`            result.Push(${item})`)
    line('        else {')
    line(`            ts_runtime_arrayDefineElement(result, next, ${item})`)
    line('            next += 1')
    line('        }')
    line('    }')
  }
  line('}')
  line('return ' + (method === 'reduce' ? inputs[0] : 'result'))
}

function functionBody(node: FunctionDeclaration, depth: number, write: WriteLine): void {
  if (node.globals.length) write(`${indentation(depth)}global ${node.globals.join(', ')}`)
  if (node.liveMap) return liveMapBody(node, node.liveMap, depth, write)
  if (node.arrayKernel) {
    if (node.arrayPipeline) emitPipeline(node.arrayPipeline, node.arrayKernel, depth, write, node.source)
    return arrayBody(node.arrayKernel, depth, write, node.source)
  }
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
      if (parameter.kind === 'sequence') {
        checks.push('Type(items) == "Array"', 'items.Length >= 1', 'items.Length <= 1000000',
          '!ObjHasOwnProp(items, "ts_runtime_arrayPropertyState")', '!ObjHasOwnProp(items, "ts_runtime_prototypeOverride")')
        inputs.push('    try storage := Buffer(items.Length * 8)', '    catch MemoryError', '        return ""',
          '    for slot, element in items {', '        if !IsSet(element) || !(element is Float)', '            return ""',
          '        NumPut("Double", element, storage, (slot - 1) * 8)', '    }',
          '    NumPut("Ptr", storage.Ptr, "Double", Float(items.Length), ' + frameBinding + ', ' + (parameter.index * 8) + ')')
      } else if (parameter.kind === 'bytes') {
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
        if (node.expression.kind === 'sequence') {
          for (const part of [node.expression.first, node.expression.last]) {
            mapped(part.kind === 'assign-value'
              ? `${part.name} ${part.operator ?? ':'}= ${render(part.value)}`
              : render(part))
          }
        } else mapped(render(node.expression))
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
        if (node.batch && encodeNumericFunction(node.batch.kernel)) {
          const { counter, count, helper, target, result, kernel, items } = node.batch
          write.regions.push({
            kind: 'function', name: helper, parameters: [{ name: 'initial' }, { name: 'items' }], globals: [],
            nativeNumbers: kernel, body: [{ kind: 'return', value: { kind: 'string', value: '' } }],
            ...(node.source && { source: node.source }),
          })
          mapped(`if IsSet(${counter}) && ${counter} is Float && ${counter} == 0 && IsSet(${target}) && IsSet(${items})`)
          mapped(`    && ${items} is Array && ${items}.Length * ${count} >= 1024 && (${items}.Length + 1) * ${count} <= 2000000`)
          mapped(`    && ((${result} := ${helper}(${target}, ${items})) is Float) {`)
          mapped(`    ${counter} := ${numberExpression(count)}`)
          mapped(`    ${target} := ${result}`)
          mapped('} else')
        }
        mapped(`while ${render(node.test)} {`)
        statements(node.batch && write.arrayLike ? [node.batch.fallback, ...node.body.slice(1)] : node.body, depth + 1, write)
        write(`${indent}}`)
        break
      case 'counted-loop':
      case 'once':
        if (node.kind === 'counted-loop' && node.region) {
          const { helper, kernel, target, result } = node.region
          write.regions.push({
            kind: 'function', name: helper, parameters: [{ name: 'initial' }], globals: [],
            nativeNumbers: kernel, body: [{ kind: 'return', value: { kind: 'string', value: '' } }],
            ...(node.source && { source: node.source }),
          })
          mapped(`if ((${result} := ${helper}(${target})) is Float)`)
          mapped(`    ${target} := ${result}`)
          mapped('else')
        }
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
          if (node.mapLoop) {
            const { flag, probes, body, integerKey } = node.mapLoop
            const exact = integerKey ? ' && ' + safeIntegerKey(valueName, integerKey) : ''
            const checks = probes.map(({ receiver, helper }) => `IsSet(${receiver}) && ${helper}(${receiver}, true)`)
            mapped(`${flag} := Type(${sourceName}) == "Array" && ${sourceName}.Length && !ObjHasOwnProp(${sourceName}, "ts_runtime_arrayPropertyState") && ${checks.join(' && ')}`)
            mapped(`for ${slotName}, ${valueName} in ${sourceName} {`)
            write(`${indent}    if ${flag} && IsSet(${valueName}) && ${valueName} is Float${exact} {`)
            write(`${indent}        ${itemName} := ${valueName}`)
            statements(body, depth + 2, write)
            write(`${indent}        continue`)
            write(`${indent}    }`)
            write(`${indent}    ${flag} := false`)
          } else mapped(`for ${slotName}, ${valueName} in ${sourceName} {`)
          // An earlier iteration can create a descriptor. Check the live array at each slot.
          const plain = `IsSet(${valueName}) && !ObjHasOwnProp(${sourceName}, "ts_runtime_arrayPropertyState")`
          value = `(${plain} ? ${valueName} : ts_runtime_arrayLikeGet(${sourceName}, ${slotName} - 1))`
        } else {
          mapped(`for ${valueName} in ${render(node.items)} {`)
          if (array) value = `${valueName} ?? ${render(array.missing)}`
        }
        if (itemName !== valueName) write(`${indent}    ${scope} ${itemName} := ${value}`)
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

export function emit(script: Script, includeMap: boolean, host = ''): { code: string; sourceMap?: SourceMapping[] } {
  const includes = script.includes.map((path) => `#Include "%A_ScriptDir%\\${path.replaceAll(';', '`;')}"`)
  const classKeys = [...script.classKeys].flatMap(([key, value]) => [stringExpression(key), stringExpression(value)])
  const classKeyTable = 'ts_runtime_classKeys() {\n' +
    '    return ' + collection('Map(', classKeys, ')', 1) + '\n}'
  const runtime = capabilities(script.runtime)
  const lines: string[] = []
  const sourceMap: SourceMapping[] = []
  const write = (text: string, source?: SourcePosition) => {
    for (const line of text.split('\n')) {
      lines.push(line)
      if (includeMap && source) sourceMap.push({ generatedLine: lines.length, ...source })
    }
  }
  const ordered = runtime.descriptors
  const writer = Object.assign(write, {
    recordConstructor: ordered ? 'ts_runtime_RecordMap' : 'Map',
    arrayLike: runtime.descriptors, closedCollections: !!script.closedCollections,
    regions: [] as FunctionDeclaration[], nativeUsed: false, nativeViewUsed: false,
  })
  statements(script.statements, 0, writer)
  statements(writer.regions, 0, writer)
  if (runtime.weak) {
    lines.push('ts_runtime_completeWeakJob()', 'ts_runtime_asyncQueue(, ts_runtime_completeWeakJob)')
  } else if (runtime.async) lines.push('ts_runtime_asyncQueue()')
  if (writer.nativeUsed) lines.push('', numericKernelRuntime)
  if (writer.nativeViewUsed) lines.push('', numericViewRuntime)
  if (host) lines.push('', host)
  const program = lines.join('\n')
  const helpers = linkProgram(script, classKeyTable, program)
  const header = ['#Requires AutoHotkey v2.0', ...includes, ...(script.runtime.has('scriptGlobal') ? ['ListLines false'] : []),
    '', ...helpers.map(renderHelper)].join('\n')
  if (includeMap) {
    const offset = header.split('\n').length
    for (const item of sourceMap) item.generatedLine += offset
  }
  return { code: (header + '\n' + program).trimEnd() + '\n', ...(includeMap ? { sourceMap } : {}) }
}

function emitPipeline(stages: NonNullable<FunctionDeclaration['arrayPipeline']>,
  reduce: NonNullable<FunctionDeclaration['arrayKernel']>, depth: number, write: WriteLine, source?: SourcePosition) {
  const line = (text: string) => write(indentation(depth) + text, source)
  const render = (e: Expression) => expression(e, depth + 1, write.recordConstructor)
  const acc = reduce.inputs[0]!, item = reduce.inputs[1]!
  const methods = new Set([...stages.map(s => s.kernel.method), 'reduce'])
  line('if A_PtrSize == 8 && Type(items) == "Array" && items.Length <= 16777216')
  line('    && !ObjHasOwnProp(items, "ts_runtime_arrayPropertyState") && !ObjHasOwnProp(items, "ts_runtime_prototypeOverride") {')
  if (write.closedCollections) line('    if true')
  else {
    line('    proto := ts_runtime_builtInPrototype("Array")')
    line('    ctor := proto.ts_runtime_arrayConstructor')
    line('    descriptor := ctor.Accessors.Get(ts_runtime_wellKnownSymbol("species"), 0)')
    line('    if descriptor && descriptor.Get == ctor.ts_runtime_originalSpecies && proto.Get("constructor", 0) == ctor')
    for (const method of methods) line(`        && proto.Get("${method}", 0) == proto.ts_runtime_pipelineMethods["${method}"]`)
  }
  line('    {')
  line(`        seed := ${acc}`)
  line('        complete := true')
  line(`        for ${item} in items {`)
  line(`            if !IsSet(${item}) || !(${item} is Float) {`)
  line(`                if !IsSet(${item}) && !ts_runtime_arrayHasIndexedPrototype()`)
  line('                    continue')
  line('                complete := false')
  line('                break')
  line('            }')
  for (const { kernel: { method, value } } of stages) {
    if (method === 'map') line(`            ${item} := ${render(value)}`)
    else {
      const predicate = value.kind === 'binary' && value.left.kind === 'call'
        ? { ...value, left: { ...value.left, callee: { kind: 'name' as const, text: 'Mod' } } } : value
      line(`            if !(${render(predicate)})`)
      line('                continue')
    }
  }
  line(`            ${acc} := ${render(reduce.value)}`)
  line('        }')
  line('        if complete')
  line(`            return ${acc}`)
  line(`        ${acc} := seed`)
  line('    }')
  line('}')
  line('items := ' + stages.reduce((input, stage) => stage.name + '(' + input + ')', 'items'))
}

function liveMapBody(fn: FunctionDeclaration, plan: NonNullable<FunctionDeclaration['liveMap']>,
  depth: number, write: WriteLine) {
  const line = (text: string) => write(indentation(depth) + text, fn.source)
  const [item, index, source] = plan.inputs
  line('items := ts_runtime_arrayLike(items)')
  line('length := ts_runtime_arrayLikeLength(items)')
  line('result := ts_runtime_arraySpeciesCreate(items, length, &fresh)')
  line('direct := fresh && length <= 16777216')
  line('plain := Type(items) == "Array"')
  line(plan.prefix ? `Loop Min(length, ${plan.prefix}) {` : 'Loop length {')
  line('    slot := A_Index')
  line('    if plain && slot <= items.Length && items.Has(slot) && !ObjHasOwnProp(items, "ts_runtime_arrayPropertyState")')
  line(`        ${item} := items[slot]`)
  line('    else if plain && !ObjHasOwnProp(items, "ts_runtime_arrayPropertyState")')
  line('        && !ObjHasOwnProp(items, "ts_runtime_prototypeOverride") && !ts_runtime_arrayHasIndexedPrototype()')
  line('        continue')
  line(`    else if !ts_runtime_arrayLikeReadPresent(items, slot - 1, &${item})`)
  line('        continue')
  if (index) line(`    ${index} := Float(slot - 1)`)
  if (source) line(`    ${source} := items`)
  statements(fn.body, depth + 1, write)
  line('    mapped := ' + expression(plan.fallback, depth + 1, write.recordConstructor))
  line('    if direct')
  line('        result[slot] := mapped')
  line('    else')
  line('        ts_runtime_arrayDefineElement(result, slot - 1, mapped)')
  line('}')
  if (!plan.prefix) return line('return result')
  line(`if length <= ${plan.prefix}`)
  line('    return result')
  arrayBody({ method: 'map', inputs: [item!], value: plan.value, fallback: plan.fallback },
    depth, write, fn.source, plan.prefix)
}
