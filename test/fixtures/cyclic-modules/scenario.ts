import { update, value } from './left.ts'
import { value as reexported } from './right.ts'
import * as firstNamespace from './async-left.ts'
import { observed } from './observer.ts'
import { trace } from './state.ts'

export async function result(): Promise<string> {
  const before = value
  update()
  const sameNamespace = await import('./async-left.ts')
  const firstFailure = await import('./failed-a.ts').catch((error: unknown) => typeof error)
  const secondFailure = await import('./failed-b.ts').catch((error: unknown) => typeof error)
  return trace + '/' + before + '/' + reexported + '/' + firstNamespace.first + '/' + observed + '/' +
    (sameNamespace === firstNamespace ? 'same' : 'different') + '/' +
    (firstFailure === 'object' && secondFailure === 'object' ? 'failed' : 'wrong')
}
