import * as state from './state.ts'
import { shared } from './namespace-merged.ts'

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
    (left === later && state === sameState && state === shared ? 'same' : 'different') + '/' + state.trace + '/' + errors + '/' + await importArguments() + '/' + await failedLink()
}

async function failedLink(): Promise<string> {
  const before = state.trace
  const first = await import('./broken-link.ts').catch(error => error)
  const second = await import('./broken-link.ts').catch(error => error)
  return [first instanceof SyntaxError, second instanceof SyntaxError, state.trace === before].join(':')
}

async function importArguments(): Promise<string> {
  const events: string[] = []
  const original = {
    [Symbol.toPrimitive](hint: string) { events.push(hint); return './plugin.ts' },
  }
  let specifier: unknown = original
  function options() {
    events.push('evaluate')
    specifier = './unused.ts'
    return { get with() { events.push('attributes'); return {} } }
  }
  const loaded = await import(specifier as './plugin.ts', options())
  const marker = {}
  const bad = { toString() { throw marker } }
  const rejected = import(bad as unknown as './plugin.ts')
  const reason = await rejected.catch(error => error)
  return [loaded === await import('./plugin.ts'), reason === marker, events.join(',')].join(':')
}
