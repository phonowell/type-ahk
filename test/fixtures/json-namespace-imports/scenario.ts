import * as namespace from './presets.json' with { type: 'json' }
import data from './presets.json' with { type: 'json' }
import { namespace as relayed } from './relay.ts'

export async function jsonNamespaceImports(): Promise<string> {
  const dynamic = await import('./presets.json', { with: { type: 'json' } })
  const sameNamespace = namespace === dynamic && namespace === relayed
  const sameData = namespace.default === data && dynamic.default === data
  const exports = Object.hasOwn(namespace, 'default') && !Object.hasOwn(namespace, 'title')
  const noPrototype = Object.getPrototypeOf(namespace) === null
  return `${sameNamespace}/${sameData}/${exports}/${noPrototype}/${namespace.default.title}/${relayed.default.options.enabled}`
}
