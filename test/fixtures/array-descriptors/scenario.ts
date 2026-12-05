export function arrayDescriptors(): string {
  const values = [2, 3, 4, 5]
  let seen = ''
  let amount = 7
  const details = {
    get(this: number[]) {
      seen += String(this.length)
      return amount
    },
    set(this: number[], value: number) {
      seen += String(this.length)
      amount = value
    },
    enumerable: true,
    configurable: true,
  }
  Object.defineProperty(values, '1', details)
  const before = values[1]
  values[1] = 9
  const mapped = values.map(value => value + 1).join(',')
  const borrowed = Reflect.get(values, '1', [0, 0])
  const symbol = Symbol('tag')
  Object.defineProperty(values, symbol, { value: 'tag' })
  const named = Object.getOwnPropertyDescriptor(values, symbol)!
  Object.defineProperty(values, '2', { configurable: false })
  const truncated = Reflect.defineProperty(values, 'length', { value: 1, writable: false })
  const length = Object.getOwnPropertyDescriptor(values, 'length')!
  const blocked = Reflect.set(values, '3', 10)
  const keys = Object.keys(values).join(',')
  const frozen = [1, 2]
  Object.freeze(frozen)
  const readonly = Reflect.set(frozen, '0', 3)
  const includes = Reflect.has(frozen, 'length')
  const view = new Uint8Array([1, 2])
  const value = Reflect.defineProperty(view, '0', { value: 300 })
  const flags = Reflect.defineProperty(view, '0', { configurable: false })
  const signedZero = Reflect.defineProperty(view, '-0', { value: 5 })
  const deletion = Reflect.deleteProperty(view, '1')
  const descriptor = Object.getOwnPropertyDescriptor(view, 0)!
  let strict = false
  try {
    Object.defineProperty(view, '3', { value: 11 })
  } catch (error) {
    strict = error instanceof TypeError
  }
  const inherited = Object.create({ enumerable: true, value: 8 })
  const generic = [2]
  Object.defineProperties(generic, { 0: inherited })
  return [
    before, mapped, borrowed, seen, named.value, named.writable, truncated, values.length, length.writable,
    blocked, keys, Reflect.has(values, '3'), Object.isFrozen(frozen), readonly, frozen[0], includes,
    value, flags, signedZero, deletion, descriptor.value, descriptor.configurable, strict, generic[0],
  ].join('|')
}
