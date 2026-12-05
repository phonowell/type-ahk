import { arrayMethods } from '../array-methods.js'

const arities: Readonly<Record<string, number>> = {
  copyWithin: 2, slice: 2, splice: 2, toSpliced: 2, with: 2,
  pop: 0, reverse: 0, shift: 0, toReversed: 0,
}

const methods = { ...arrayMethods, push: 'ts_runtime_arrayPush' }
const installMethods = Object.entries(methods).map(([key, target]) =>
  `    ts_runtime_intrinsicProperty(prototype, "${key}", ts_runtime_IntrinsicFunction("${key}", ${arities[key] ?? 1}.0, ${target}, false, true), true, true)`,
).join('\n')

export const arrayPrototypeRuntime = `ts_runtime_installArrayPrototype(prototype) {
${installMethods}
}`
