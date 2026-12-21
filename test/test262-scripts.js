import { parse } from 'acorn'

// Compile literal host scripts ahead of time. Their declarations share the
// same realm as the caller, but never capture the caller's local variables.
function constantText(node) {
  if (node.type === 'Literal' && typeof node.value === 'string') return node.value
  if (node.type !== 'BinaryExpression' || node.operator !== '+') return
  const left = constantText(node.left)
  const right = constantText(node.right)
  if (left !== undefined && right !== undefined) return left + right
}

function declarations(tree) {
  const variables = new Set()
  const functions = new Map()
  const lexical = new Map()
  for (const statement of tree.body) {
    if (statement.type === 'FunctionDeclaration') functions.set(statement.id.name, statement)
    if (statement.type === 'ClassDeclaration') lexical.set(statement.id.name, 'class')
    if (statement.type !== 'VariableDeclaration') continue
    for (const { id } of statement.declarations) {
      if (id.type !== 'Identifier') continue
      if (statement.kind === 'var') variables.add(id.name)
      else lexical.set(id.name, statement.kind)
    }
  }
  return { variables, functions, lexical }
}

const options = { ecmaVersion: 'latest', sourceType: 'script' }
const quote = JSON.stringify

function scriptBody(text, outer) {
  let tree
  try { tree = parse(text, options) } catch (error) {
    if (!(error instanceof SyntaxError)) throw error
    return 'throw new SyntaxError(' + quote(error.message) + ')'
  }
  const { variables, functions, lexical } = declarations(tree)
  const lines = []
  const slice = node => text.slice(node.start, node.end)
  const names = [...lexical.keys(), ...variables, ...functions.keys()]
  for (const name of names) {
    if (outer.lexical.has(name) || lexical.has(name) && (outer.variables.has(name) || outer.functions.has(name))) {
      return 'throw new SyntaxError(' + quote('Conflicting global declaration ' + name) + ')'
    }
  }
  lines.push(`ScriptHostDeclare(${quote([...lexical])}, ${quote([...variables])}, [${[...functions].map(
    ([name, node]) => '[' + quote(name) + ', (' + slice(node) + ')]').join(',')}]);`)
  for (const statement of tree.body) {
    if (statement.type === 'FunctionDeclaration') continue
    if (statement.type === 'ClassDeclaration') {
      lines.push(`ScriptHostInitialize(${quote(statement.id.name)}, (${slice(statement)}));`)
    } else if (statement.type === 'VariableDeclaration') {
      for (const { id, init } of statement.declarations) {
        if (id.type !== 'Identifier') return 'throw new TypeError("Unsupported script binding pattern")'
        if (statement.kind !== 'var') lines.push(`ScriptHostInitialize(${quote(id.name)}, ${init ? slice(init) : 'undefined'});`)
        else if (init) lines.push(`${id.name} = (${slice(init)});`)
      }
    } else if (statement.type === 'ExpressionStatement') {
      lines.push((statement === tree.body.at(-1) ? 'return ' : '') + '(' + slice(statement.expression) + ');')
    } else return 'throw new TypeError("Unsupported host script statement")'
  }
  return lines.join('\n')
}

export function scriptHost(source) {
  if (!source.includes('evalScript')) return ''
  const tree = parse(source, options)
  const outer = declarations(tree)
  const texts = new Set()
  function visit(node) {
    if (node.type === 'CallExpression' && node.callee.type === 'MemberExpression' &&
        node.callee.object.name === '$262' && node.callee.property.name === 'evalScript' && node.arguments.length) {
      const text = constantText(node.arguments[0])
      if (text !== undefined) texts.add(text)
    }
    for (const child of Object.values(node)) {
      if (Array.isArray(child)) {
        for (const item of child) if (item?.type) visit(item)
      } else if (child?.type) visit(child)
    }
  }
  visit(tree)
  if (!texts.size) return ''
  let key = '__hostScriptSource'
  while (source.includes(key) || [...texts].some(text => text.includes(key))) key += '_'
  const cases = [...texts].map(text => `if (${key} === ${quote(text)}) {\n${scriptBody(text, outer)}\nreturn;\n}`)
  return `evalScript(${key}) {\n${cases.join('\n')}\nthrow new TypeError("Dynamic host script");\n},`
}
