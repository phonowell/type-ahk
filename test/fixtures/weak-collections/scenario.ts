export function weakCollections(): string {
  const key = Object.freeze({ value: 1 })
  const symbol = Symbol('symbol')
  const registered = Symbol.for('registered')
  const MapConstructor = WeakMap
  const map = new MapConstructor([[key, 2]])
  const other = new WeakMap<object, number>()
  const set = new WeakSet([key])
  const symbols = (new WeakMap<object, string>() as any).set(symbol, 'symbol value')
  const get = WeakMap.prototype.get
  const desc = Object.getOwnPropertyDescriptor(WeakSet.prototype, 'add')!
  const rejects = (callback: () => unknown) => {
    try { callback() } catch (error) { return error instanceof TypeError }
    return false
  }
  let closed = 0
  function* invalid(): Generator<any> {
    try { yield [null, 3] } finally { closed++ }
  }
  const roundTrip = [get.call(map, key), map.get({ value: 1 }), other.has(key), set.has(key), symbols.get(symbol),
    map.delete(key), map.delete(key), set.delete(key), set.has(key), Object.keys(key).join(',')]
  const invalidInputs = [rejects(() => get.call(set as any, key)), rejects(() => (MapConstructor as any)()),
    rejects(() => symbols.set(registered, 'invalid')), rejects(() => new WeakMap(invalid())), closed, symbols.has(registered),
    (set as any).has(0), (map as any).get(null), (map as any).delete(null)]
  const json = JSON
  const parse = json.parse
  const stringify = json.stringify
  const metadata = Object.getOwnPropertyDescriptor(json, 'parse')!
  return [
    ...roundTrip, ...invalidInputs, map instanceof MapConstructor, map.constructor === MapConstructor,
    Object.getPrototypeOf(map) === WeakMap.prototype, Object.prototype.toString.call(set), desc.value.name,
    desc.value.length, desc.enumerable, desc.configurable, desc.writable, json === JSON,
    Object.prototype.toString.call(json), parse.name, parse.length, stringify.length, metadata.enumerable,
    metadata.writable, metadata.configurable, stringify(parse.call(null, '{"item":4}')),
  ].join('|')
}
