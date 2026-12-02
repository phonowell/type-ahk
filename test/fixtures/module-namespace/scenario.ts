import * as first from './source.ts'
import * as second from './source.ts'
import * as bridge from './relay.ts'
import { live } from './relay.ts'

function lookup(space: typeof first, key: 'alpha' | 'zeta'): number {
  return space[key]
}

const before = lookup(live, 'alpha')
const snapshot = { ...bridge.live }
live.advance()
const after = lookup(second, 'alpha')
let keys = ''
for (const key in first) keys += key + '/'

const writable: { alpha: number } = live
let rejected = false
try {
  writable.alpha = 50
} catch {
  rejected = true
}
const deletable: { alpha?: number } = live
try {
  delete deletable.alpha
} catch {
  keys += 'read-only/'
}
export const result = before + '/' + after + '/' + snapshot.alpha + '/' + keys + first.default + '/' +
  (first === second && first === live ? 'same' : 'different') + '/' + (rejected ? 'protected' : 'writable')
