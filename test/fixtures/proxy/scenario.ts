export function proxyOperations(): string {
  const original = Object.getPrototypeOf(Number.prototype)
  let observed = false
  try {
    Object.setPrototypeOf(Number.prototype, new Proxy({}, {
      set(_, key, value, receiver) { observed = receiver === 3 && key === 'field' && value === 4; return true },
    }))
    const number: any = 3
    number.field = 4
    if (!observed) throw new Error('primitive receiver')
  } finally { Object.setPrototypeOf(Number.prototype, original) }
  const handle = Proxy.revocable(function () {}, {
    get() { handle.revoke(); return undefined },
  })
  try {
    Reflect.construct(handle.proxy, [])
    throw new Error('revoked constructor accepted')
  } catch (error) {
    if (!(error instanceof TypeError)) throw error
  }
  class Replacement {
    constructor() { return new Proxy(this, {}) }
  }
  class Private extends Replacement {
    get #number() { return 4 }
    #double() { return this.#number * 2 }
    result() { return this.#double() }
  }
  if (new Private().result() !== 8) throw new Error('replacement receiver private methods')
  const nestedArray = new Proxy(new Proxy([1, 2], {}), {})
  let total = 0
  for (const n of nestedArray) total += n
  nestedArray[0] = 5
  const stringBox = new String('a')
  const forwarded = new Proxy(new Proxy(stringBox, {}), {})
  Object.defineProperty(forwarded, '4', { value: 'extra' })
  function Example() {}
  const constructor = new Proxy(new Proxy(Example, {}), {})
  Object.defineProperty(constructor, 'prototype', { value: null, writable: false })
  if (Example.prototype !== null || Reflect.set(constructor, 'prototype', {}) ||
      total !== 3 || nestedArray[0] !== 5 || stringBox[4] !== 'extra') throw new Error('nested proxy forwarding')
  const symbol = Symbol('key')
  const target = { value: 1, [symbol]: 7 }
  const handler = {
    get(object: typeof target, key: PropertyKey, receiver: any) {
      return key === 'receiver' ? receiver : Reflect.get(object, key, receiver)
    },
    set(object: typeof target, key: PropertyKey, value: number, receiver: any) {
      return this === handler && Reflect.set(object, key, value + 1, receiver)
    },
    ownKeys() { return [symbol, 'value'] },
    has(object: typeof target, key: PropertyKey) { return key === 'extra' || Reflect.has(object, key) },
  }
  const proxy = new Proxy(target, handler)
  proxy.value = 4
  const exposed = target.value === 5 && proxy.value === 5 && Reflect.get(proxy, 'receiver', target) === target &&
    ('extra' in proxy) && Object.keys(proxy).join(',') === 'value' && Reflect.ownKeys(proxy)[0] === symbol
  const inherited = Object.create(proxy)
  const receiver = inherited.receiver === inherited

  const captured: string[] = []
  const plain = { field: 1 }
  const trapped = new Proxy(plain, {
    defineProperty(value, key, descriptor) {
      captured.push('define')
      return Reflect.defineProperty(value, key, descriptor)
    },
    deleteProperty(value, key) {
      captured.push('delete')
      return Reflect.deleteProperty(value, key)
    },
    getOwnPropertyDescriptor(value, key) {
      captured.push('descriptor')
      return Reflect.getOwnPropertyDescriptor(value, key)
    },
    getPrototypeOf(value) { return Reflect.getPrototypeOf(value) },
    setPrototypeOf(value, next) { return Reflect.setPrototypeOf(value, next) },
    preventExtensions(value) { return Reflect.preventExtensions(value) },
    isExtensible(value) { return Reflect.isExtensible(value) },
  })
  const prototype = {}
  const changed = Reflect.setPrototypeOf(trapped, prototype) && Object.getPrototypeOf(trapped) === prototype &&
    Reflect.defineProperty(trapped, 'field', { value: 8 }) &&
    Object.getOwnPropertyDescriptor(trapped, 'field')!.value === 8 &&
    Reflect.deleteProperty(trapped, 'field') && Reflect.preventExtensions(trapped) && !Object.isExtensible(trapped)

  function add(this: { start: number }, number: number): number { return this.start + number }
  const wrapped = new Proxy(add, {
    apply(callback, context, args) { return Reflect.apply(callback, context, args) * 2 },
  })
  class Box {
    value: number
    constructor(value: number) { this.value = value }
  }
  const construction = new Proxy(Box, {
    construct(_target, args, newTarget) { return { value: args[0] + 1, newTarget } },
  })
  const box = new construction(10) as any
  const invoked = typeof proxy === 'object' && typeof wrapped === 'function' &&
    Reflect.apply(wrapped, { start: 3 }, [7]) === 20 && box.value === 11 && box.newTarget === construction

  const locked = Object.freeze({ key: 1 })
  const dishonest = new Proxy(locked, {
    get() { return 2 },
    set() { return true },
    has() { return false },
    deleteProperty() { return true },
    ownKeys() { return [] },
    getOwnPropertyDescriptor() { return undefined },
    defineProperty() { return true },
  })
  let rejected = 0
  for (const attempt of [
    () => Reflect.get(dishonest, 'key'),
    () => Reflect.set(dishonest, 'key', 2),
    () => Reflect.has(dishonest, 'key'),
    () => Reflect.deleteProperty(dishonest, 'key'),
    () => Reflect.ownKeys(dishonest),
    () => Reflect.getOwnPropertyDescriptor(dishonest, 'key'),
    () => Reflect.defineProperty(dishonest, 'extra', { value: 0 }),
  ]) {
    try { attempt() } catch (error) { if (error instanceof TypeError) rejected++ }
  }
  const revocable = Proxy.revocable({ value: 1 }, {})
  const before = revocable.proxy.value
  revocable.revoke()
  revocable.revoke()
  try { Reflect.get(revocable.proxy, 'value') } catch (error) { if (error instanceof TypeError) rejected++ }
  return [exposed, receiver, changed, invoked, captured.join(','), before, rejected].join('/')
}
