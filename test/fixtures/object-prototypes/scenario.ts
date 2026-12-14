type RecordWithPrototype = {
  label?: string
  value?: string
  fallback?: string
  amount?: number
  sink?: number
  total?: number
  describe?(): string
}

export function objectPrototypes(): string {
  const root: RecordWithPrototype = {
    label: 'root',
    fallback: 'from root',
    get total(): number { return this.amount ?? 0 },
    set total(value: number) { this.sink = value * 2 },
    describe(): string { return this.label ?? 'missing' },
  }
  const alternate: RecordWithPrototype = { fallback: 'alternate' }
  const object = Object.create(root) as RecordWithPrototype
  object.label = 'child'
  object.amount = 4
  object.total = 7
  const before = object.describe?.() + '/' + object.total + '/' + object.sink
  const own = Object.hasOwn(object, 'label') && !Object.hasOwn(object, 'fallback') && 'fallback' in object
  const clone = { ...object }
  let keys = ''
  for (const key in object) keys += key + '/'
  delete object.label
  const inherited = object.label
  const identity = Object.getPrototypeOf(object) === root
  Object.setPrototypeOf(object, alternate)
  const after = Object.getPrototypeOf(object) === alternate && object.fallback === 'alternate'
  let cycle = false
  try { Object.setPrototypeOf(alternate, object) } catch { cycle = true }
  const bare = Object.create(null) as RecordWithPrototype
  const bareWorks = Object.getPrototypeOf(bare) === null && !('label' in bare)
  const fromLiteral = { __proto__: root, own: true }
  const computed = { ['__proto__']: 'data' }
  const literals = Object.getPrototypeOf(fromLiteral) === root &&
    Object.getPrototypeOf(computed) === Object.prototype && Object.hasOwn(computed, '__proto__')
  const shadow = Object.create(root) as RecordWithPrototype
  Object.defineProperty(shadow, 'label', { value: undefined, configurable: true })
  const shadowsWithUndefined = shadow.label === undefined
  delete shadow.label
  return `${before}/${own}/${keys}${clone.label}/${clone.fallback}/${inherited}/${identity}/${after}/${cycle}/${bareWorks}/${literals}/${shadowsWithUndefined}/${shadow.label}/${globalObject()}/${legacyAccessors()}/${mixedPrototypes()}/${computedKeys()}`
}

function computedKeys(): string {
  const events: string[] = []
  const property = Symbol('property')
  const key = {
    [Symbol.toPrimitive](hint: string) { events.push(hint); return property },
  }
  const fallback = { toString: null, valueOf() { events.push('valueOf'); return 4 } }
  const record = {
    // @ts-expect-error JavaScript accepts an object as a computed key.
    [key]: events.push('value'),
    // @ts-expect-error JavaScript converts the result of valueOf to a key.
    [fallback]() { return 6 },
    // @ts-expect-error JavaScript converts null to a key.
    [null]: 9,
  } as any
  return [record[property], record[4](), record.null, Object.keys(record).join(','), events.join(',')].join(':')
}

function legacyAccessors(): string {
  const prototype: any = {}
  const key = Symbol('accessor')
  function get(this: any) { return this.saved }
  function set(this: any, value: number) { this.saved = value * 2 }
  prototype.__defineGetter__(key, get)
  prototype.__defineSetter__(key, set)
  const child = Object.create(prototype) as any
  child[key] = 9
  const descriptor = Object.getOwnPropertyDescriptor(prototype, key)!
  const values = [child[key], child.__lookupGetter__(key) === get, child.__lookupSetter__(key) === set,
    descriptor.enumerable, descriptor.configurable]
  Object.defineProperty(child, key, { value: 3 })
  let rejected = false
  try { prototype.__defineGetter__(key, null) } catch (error) { rejected = error instanceof TypeError }
  return values.concat(child.__lookupGetter__(key) === undefined, child.__lookupSetter__(key) === undefined, rejected).join(':')
}

function mixedPrototypes(): string {
  const items = [1, 2] as any
  const parent = {
    get total() { return (this as any)[0] + (this as any).length },
    set total(value: number) { (this as any)[0] = value },
  }
  Object.setPrototypeOf(items, parent)
  items.total = 5
  items[2] = 8
  const child = Object.create(items) as any
  const literal = { __proto__: items } as any
  const actual = Reflect.get(items, 'total', { 0: 9, length: 1 })
  const accepted = Reflect.set(items, 'extra', 7)
  Object.preventExtensions(items)
  const refused = Reflect.setPrototypeOf(items, null)
  let primitiveRejected = false
  try { Reflect.setPrototypeOf({}, Symbol() as any) } catch (error) { primitiveRejected = error instanceof TypeError }
  const unqueried = new Proxy({}, { getPrototypeOf() { throw new Error('unexpected prototype query') } })
  const target = {}
  const proxyAccepted = Reflect.setPrototypeOf(target, unqueried) && Object.getPrototypeOf(target) === unqueried
  const callablePrototype = { __proto__: function () {} }
  return [items.total, actual, accepted, items.extra, child[2], 2 in child, literal[0], Array.isArray(items),
    items instanceof Array, Object.getPrototypeOf(items) === parent, refused, primitiveRejected, proxyAccepted,
    Object.getPrototypeOf(callablePrototype).name === '', Object.setPrototypeOf(0n, null) === 0n].join(':')
}

function globalObject(): string {
  const realm = globalThis
  const descriptor = Object.getOwnPropertyDescriptor(realm, 'globalThis')!
  const infinity = Object.getOwnPropertyDescriptor(realm, 'Infinity')!
  const key = Symbol('global')
  const lexical = (globalThis: number) => globalThis + 1
  Reflect.set(realm, key, 7)
  const value = Reflect.get(realm, key)
  const deleted = Reflect.deleteProperty(realm, key)
  return [
    realm.globalThis === realm, realm.Object === Object, realm.Map === Map, realm.parseInt === parseInt,
    realm.Reflect === Reflect, descriptor.enumerable, descriptor.writable, descriptor.configurable,
    infinity.value === Infinity, infinity.writable, value, deleted, lexical(3),
  ].join(':')
}
