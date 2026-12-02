import { state } from './state.ts'

type Target = './plugin.ts' | './second.ts' | './missing.ts'
type Plugin = { message: string }

function choose(target: Target): Target {
  state.trace += 'choose/'
  return target
}

function load(target: Target): Promise<Plugin> {
  return import(choose(target))
}

export async function computedImport(): Promise<string> {
  const pending = load('./plugin.ts')
  state.trace += 'pending/'
  const first = await pending
  const again = await load('./plugin.ts')
  const second = await load('./second.ts')
  try {
    await load('./missing.ts')
  } catch {
    state.trace += 'missing/'
  }
  return state.trace + first.message + '/' + second.message + '/' + (first === again ? 'same' : 'different')
}
