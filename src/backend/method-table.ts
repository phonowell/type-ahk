// Descriptor order is observable via Reflect.ownKeys. Keep each entry's
// own implementation and arity, sharing only the installation sequence.
export type Method = readonly [key: string, length: number, implementation: string]

export function installMethods(target: 'prototype' | 'constructor', methods: readonly Method[], usesReceiver = target === 'prototype'): string {
  const entries = methods.map(([key, length, implementation]) => `        ["${key}", ${length}.0, ${implementation}]`)
  const receiver = usesReceiver ? ', false, true' : ''
  return `    for spec in [
${entries.join(',\n')}
    ] {
        method := ts_runtime_IntrinsicFunction(spec[1], spec[2], spec[3]${receiver})
        ts_runtime_intrinsicProperty(${target}, spec[1], method)
    }`
}
