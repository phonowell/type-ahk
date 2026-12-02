import presets from './presets.json' with { type: 'json' }
import { presets as reExported } from './re-export.ts'

export async function jsonImportAttributes(): Promise<string> {
  let trace = ''
  function specifier(): './presets.json' {
    trace += 'specifier/'
    return './presets.json'
  }
  function attributes(type: string): { with: { type: string } } {
    trace += 'attributes/'
    return { with: { type } }
  }
  const pending: Promise<{ default: typeof presets }> = import(specifier(), attributes('json'))
  const dynamic = await pending
  const repeated = await import('./presets.json', { with: { type: 'json' } })
  presets.title = 'Updated workspace'
  try {
    await import('./presets.json')
  } catch {
    trace += 'missing/'
  }
  try {
    await import('./presets.json', attributes('other'))
  } catch {
    trace += 'unsupported/'
  }
  const sameValue = presets === dynamic.default && presets === reExported
  const sameModule = dynamic === repeated
  const variant = presets.variants[0]!
  return `${trace}${sameValue}/${sameModule}/${dynamic.default.title}/${variant.name}/${variant.enabled}/${presets.fallback}`
}
