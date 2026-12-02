import * as state from './state.ts'

export async function scenario(): Promise<string> {
  const before = state.trace
  const first = import('./plugin.ts')
  const second = import('./plugin.ts')
  const during = state.trace
  const left = await first
  const right = await second
  const beforeValue = right.count
  left.increment()
  const later = await import('./plugin.ts')
  const sameState = await import('./state.ts')
  let errors = ''
  const rejected = import('./broken.ts').catch((reason: unknown) => reason as string)
  const duplicate = import('./broken.ts').catch((reason: unknown) => reason as string)
  errors += await rejected
  errors += await duplicate
  errors += await import('./broken.ts').catch((reason: unknown) => reason as string)
  if (left !== right) await import('./unused.ts')
  return before + '/' + during + '/' + beforeValue + '/' + later.count + '/' +
    (left === later && state === sameState ? 'same' : 'different') + '/' + state.trace + '/' + errors
}
