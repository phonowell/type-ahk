import * as self from './scenario.ts'
import * as first from './source.ts'
import * as second from './source.ts'
import * as bridge from './relay.ts'
import { live } from './relay.ts'

function lookup(space: typeof first, key: 'alpha' | 'zeta'): number {
  return space[key]
}

// @ts-expect-error Missing export names evaluate to undefined.
if (first.missingExport !== undefined) throw new Error('missing namespace property')
let failures = 0
try { Object.keys(self) } catch (error) { if (error instanceof ReferenceError) failures++ }
try { Object.prototype.propertyIsEnumerable.call(self, 'result') } catch (error) { if (error instanceof ReferenceError) failures++ }
try {
  // @ts-expect-error Module imports reject direct writes.
  first.alpha = 50
} catch (error) { if (error instanceof TypeError) failures++ }
if (failures !== 3) throw new Error('namespace initialization or assignment')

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
const exportDescriptor = Object.getOwnPropertyDescriptor(first, 'alpha')!
const tagDescriptor = Object.getOwnPropertyDescriptor(first, Symbol.toStringTag)!
const reflection = [Object.getPrototypeOf(first) === null, Object.isExtensible(first), Object.isSealed(first),
  exportDescriptor.value === after, exportDescriptor.writable, exportDescriptor.enumerable, exportDescriptor.configurable,
  tagDescriptor.value, tagDescriptor.enumerable, Object.getOwnPropertySymbols(first)[0] === Symbol.toStringTag,
  Reflect.set(first, 'alpha', after), Reflect.deleteProperty(first, 'alpha'),
  Reflect.defineProperty(first, 'alpha', { value: after }), Reflect.defineProperty(first, 'alpha', { writable: false }),
  Reflect.defineProperty(first, Symbol.toStringTag, { value: 'Module' })].join(':')
export const result = before + '/' + after + '/' + snapshot.alpha + '/' + keys + first.default + '/' +
  (first === second && first === live ? 'same' : 'different') + '/' + (rejected ? 'protected' : 'writable') + '/' + reflection
