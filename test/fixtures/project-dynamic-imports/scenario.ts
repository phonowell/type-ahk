import { record, trace } from './state.ts'

function load(label: string): Promise<{ label: string }> {
  record('load ' + label)
  return import('./' + label + '.ts')
}

export async function projectDynamicImports(): Promise<string> {
  const first = await load('beta')
  const second = await load('alpha')
  const again = await load('unused/../beta')
  try { await load('missing') } catch { record('missing') }
  return `${trace}${first.label}/${second.label}/${first === again}`
}
