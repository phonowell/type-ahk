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
  return `${before}/${own}/${keys}${clone.label}/${clone.fallback}/${inherited}/${identity}/${after}/${cycle}/${bareWorks}/${literals}/${shadowsWithUndefined}/${shadow.label}/${globalObject()}`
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
