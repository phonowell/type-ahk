import { genericArithmetic } from '../../optimizer/numeric-region.js'
import { pipeline } from '../../optimizer/array-pipeline.js'
import ts from 'typescript'
import { call, name, type Expression, type Statement } from '../../ahk.js'
import type { Scope } from './context.js'

function scalar(node: Expression, inputs: readonly string[]): boolean {
  switch (node.kind) {
    case 'number': return true
    case 'name': return inputs.includes(node.text)
    case 'group': return scalar(node.value, inputs)
    case 'binary': return ['+', '-', '*', '==', '<', '>', '<=', '>='].includes(node.operator) &&
      scalar(node.left, inputs) && scalar(node.right, inputs)
    case 'call': return node.callee.kind === 'name' && node.callee.text === 'ts_runtime_numberRemainder' &&
      node.args.every(arg => scalar(arg, inputs))
    default: return false
  }
}

// A fresh invocation normally provides fresh locals. Admit only bodies
// without local declarations, nested closures or non-local control flow.
function linearEffects(body: readonly Statement[]): boolean {
  return body.every(s => s.kind === 'expression' || s.kind === 'assignment' || s.kind === 'indexed-assignment' ||
    s.kind === 'member-assignment' || (s.kind === 'if' && linearEffects(s.then) && linearEffects(s.otherwise ?? [])))
}

// The first condition sees a fresh index. If an earlier branch changes it,
// that can only happen inside the prefix, where we execute the whole body.
function effectPrefix(body: readonly Statement[], inputs: string[], value: Expression): number | undefined {
  if (!inputs[1] || !scalar(value, [inputs[0]!])) return
  let prefix = 0
  for (const s of body) {
    if (s.kind !== 'if' || s.otherwise || s.test.kind !== 'binary' || s.test.operator !== '==') return
    const { left, right } = s.test
    const [key, bound] = left.kind === 'name' ? [left, right] : [right, left]
    if (key.kind !== 'name' || key.text !== inputs[1] || bound.kind !== 'number' ||
        !Number.isSafeInteger(bound.value) || bound.value < 0 || bound.value >= 4294967295) return
    prefix = Math.max(prefix, bound.value + 1)
  }
  return prefix
}

// Only consume the fresh callback belonging to this call. Never rewrite a
// shared reference or a closure with setup, captures or default arguments.
export function inlineArrayCall(method: string, node: ts.CallExpression, receiver: Expression,
  args: readonly Expression[], scope: Scope): Expression | undefined {
  if (method !== 'map' && method !== 'filter' && method !== 'reduce') return
  const count = method === 'reduce' ? 2 : 1
  const arrow = node.arguments[0], callback = args[0]
  if (method === 'map' && arrow && ts.isArrowFunction(arrow) && ts.isBlock(arrow.body) &&
      !scope.suspensionSites && args.length === 1 && !arrow.modifiers?.length && arrow.parameters.length > 0 &&
      arrow.parameters.length <= 3 && arrow.parameters.every(p => ts.isIdentifier(p.name) && !p.initializer && !p.dotDotDotToken) &&
      callback?.kind === 'call' && callback.callee.kind === 'name' && callback.callee.text === 'ts_runtime_functionSource') {
    const bound = callback.args[0], fn = scope.callbacks.at(-1)
    if (bound?.kind !== 'bind' || !fn || bound.name !== fn.name || fn.rest || fn.globals.length ||
        fn.parameters.length !== arrow.parameters.length || !fn.parameters.every(p => p.optional)) return
    const inputs = fn.parameters.map(p => p.name)
    const result = fn.body.at(-1)
    const effects = fn.body.slice(inputs.length, -1)
    if (result?.kind !== 'return' || !result.value || !effects.length || !linearEffects(effects) ||
        !scalar(result.value, inputs) || !inputs.every((id, i) => {
          const init = fn.body[i]
          return init?.kind === 'if' && init.then.length === 1 &&
            init.then[0]?.kind === 'assignment' && init.then[0].name === id
        })) return
    const prefix = effectPrefix(effects, inputs, result.value)
    scope.callbacks[scope.callbacks.length - 1] = {
      ...fn, parameters: [{ name: 'items' }], body: effects, liveMap: {
        inputs, value: result.value, fallback: genericArithmetic(result.value), ...(prefix && { prefix }),
      },
    }
    return call(name(fn.name), [receiver])
  }
  if (scope.suspensionSites || args.length !== count || !arrow || !ts.isArrowFunction(arrow) ||
      ts.isBlock(arrow.body) || arrow.modifiers?.length || arrow.parameters.length !== count ||
      arrow.parameters.some(p => !ts.isIdentifier(p.name) || p.initializer || p.dotDotDotToken) ||
      callback?.kind !== 'call' || callback.callee.kind !== 'name' ||
      callback.callee.text !== 'ts_runtime_functionSource' || (args[1] && args[1].kind !== 'number')) return
  const bound = callback.args[0], fn = scope.callbacks.at(-1)
  if (bound?.kind !== 'bind' || !fn || fn.name !== bound.name || fn.globals.length || fn.rest ||
      fn.parameters.length !== count || fn.body.length !== count + 1) return
  const inputs = fn.parameters.map(p => p.name)
  const result = fn.body.at(-1)
  if (result?.kind !== 'return' || result.value?.kind !== 'binary' || !scalar(result.value, inputs)) return
  const parameters = [{ name: 'items' }]
  if (method === 'reduce') parameters.push({ name: inputs[0]! })
  const plan = method === 'reduce' && pipeline(receiver, { method, inputs, value: result.value }, scope.callbacks)
  if (plan) receiver = plan.source
  scope.callbacks[scope.callbacks.length - 1] = {
    ...(plan && { arrayPipeline: plan.stages }),
    ...fn, parameters, body: [], arrayKernel: { method, inputs, value: result.value, fallback: genericArithmetic(result.value) },
  }
  return call(name(fn.name), [receiver, ...args.slice(1)])
}
