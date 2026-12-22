export function keyedCollections(): string {
  const item = {}
  const mark = Symbol('mark')
  const map = new Map<unknown, string>([[-0, 'zero'], [NaN, 'nan'], [item, 'object'], [mark, 'symbol']])
  const iterator = map.entries()
  const first = iterator.next().value
  const structuralIterator: any = iterator
  const iteratorIdentity = structuralIterator[Symbol.iterator]() === iterator
  const dynamicEntry = (map.entries() as any).next().value[1]
  map.set(NaN, 'updated').set(1n, 'bigint').set(1, 'number').set(true, 'boolean')
  const removed = map.delete(item) && !map.has({})
  map.set(item, 'again')
  let tail = ''
  for (const [, value] of iterator) tail += value + '/'
  const caseSensitive = new Map([['A', 1], ['a', 2]])
  const caseOrder = caseSensitive.get('A') === 1 && caseSensitive.get('a') === 2
  const normalizedZero = first !== undefined && Object.is(first[0], 0)

  const set = new Set([2, 2, 4])
  let seen = ''
  set.forEach(function (this: { prefix: string }, value, key, collection) {
    if (value === key && collection === set) seen += this.prefix + value
    if (value === 2) {
      collection.clear()
      collection.add(6)
    }
  }, { prefix: 'x' })
  const [[key, value]] = [...set.entries()]
  const [defaultKey] = [...map[Symbol.iterator]()]
  return `${abruptEntry()}/${normalizedZero}/${caseOrder}/${iteratorIdentity}/${dynamicEntry}/${map.get(0)}/${map.get(NaN)}/${map.size}/${removed}/${tail}` +
    `${seen}/${key}/${value}/${defaultKey?.[1]}/${keyEdgeCases()}|${sharedSlots()}|${collectionIntrinsics()}|${arraySources()}|${overriddenMethods()}|${computedCollectionRead()}`
}

function overriddenMethods(): string {
  const map = new Map([[1, 'original']])
  const descriptor = Object.getOwnPropertyDescriptor(Map.prototype, 'get')!
  const original = map.get
  const order: string[] = []
  let sameReceiver = false
  Object.defineProperty(Map.prototype, 'get', {
    configurable: true,
    get(this: Map<number, string>) {
      sameReceiver = this === map
      order.push('lookup')
      return original
    },
  })
  try {
    const replace = () => {
      order.push('argument')
      Object.defineProperty(Map.prototype, 'get', { value: () => 'replacement', writable: true })
      return 1
    }
    const first = map.get(replace())
    const second = map.get(1)
    map.get = () => 'own'
    return [first, second, map.get(1), sameReceiver, order.join(',')].join('/')
  } finally {
    Object.defineProperty(Map.prototype, 'get', descriptor)
  }
}

function arraySources(): string {
  const set = new Set([1, , 1, 4])
  const map = new Map<number | undefined, string | undefined>([[1, 'one'], [undefined, 'hole'], [1, 'updated']])
  let invalidEntry = false
  try {
    new Map(new Array<[number, string]>(1))
  } catch (error) {
    invalidEntry = error instanceof TypeError
  }
  const zero = new Set([-0]).values().next().value
  const zeros = new Set([0])
  zeros.add(-0)
  const mapZero = new Map([[-0, -0]])
  const sparsePair = new Array<string>(2)
  sparsePair[1] = 'value'
  const fromSparsePair = new Map([sparsePair as [string, string]])
  return [
    set.size, set.has(undefined), [...set].join(','), map.size, map.get(1), map.get(undefined), invalidEntry,
    new Map(null).size, new Set(undefined).size, Object.is(zero, 0), fromSparsePair.get(undefined as unknown as string),
    Object.is(zeros.values().next().value, 0), Object.is(mapZero.get(0), -0),
  ].join('/')
}

function collectionIntrinsics(): string {
  const MapAlias = Map
  const SetAlias = Set
  const map = new MapAlias<unknown, unknown>([[1, 2]])
  const set = new SetAlias([1, 2])
  const groupBy = MapAlias.groupBy
  const keys = groupBy([2, 4, 3], value => value % 2).get(0)?.join(',')
  const size = Object.getOwnPropertyDescriptor(MapAlias.prototype, 'size')!
  const method = Object.getOwnPropertyDescriptor(MapAlias.prototype, 'set')!
  const prototype = Object.getOwnPropertyDescriptor(MapAlias, 'prototype')!
  const sameMethods = map.get === MapAlias.prototype.get && set.values === SetAlias.prototype.values &&
    MapAlias.prototype.entries === MapAlias.prototype[Symbol.iterator] &&
    SetAlias.prototype.keys === SetAlias.prototype[Symbol.iterator]
  const insertion = (map.set as any).call(map) === map && map.has(undefined) && map.get(undefined) === undefined
  const identity = Object.getPrototypeOf(map) === MapAlias.prototype && map instanceof MapAlias &&
    map.constructor === MapAlias && SetAlias[Symbol.species] === SetAlias
  const tags = Object.prototype.toString.call(map) + Object.prototype.toString.call(set)
  let brand = false
  let requiresNew = false
  try { size.get!.call(set) } catch (error) { brand = error instanceof TypeError }
  try { (MapAlias as any)() } catch (error) { requiresNew = error instanceof TypeError }
  return [MapAlias.name, MapAlias.length, SetAlias.name, size.get!.name, method.value.length, prototype.writable,
    sameMethods, insertion, identity, tags, brand, requiresNew, keys].join('/')
}

function keyEdgeCases(): string {
  const map = new Map<unknown, string>([
    [0, 'number'], [false, 'boolean'], [0n, 'bigint'], ['0', 'string'],
    [1.25, 'fraction'], [1.2500000000000002, 'adjacent'], [':bigint:0', 'prefix'],
    [Number.MIN_VALUE, 'subnormal'], [Infinity, 'infinity'], [-Infinity, 'negative'],
  ])
  const distinct = [0, false, 0n, '0', 1.25, 1.2500000000000002, ':bigint:0', Number.MIN_VALUE, Infinity, -Infinity]
    .map(key => map.get(key)).join(',')
  const active = map.values()
  const completed = new Map<unknown, string>()
  const done = completed.values()
  done.next()
  active.next()
  map.clear()
  map.clear()
  map.set(NaN, 'new')
  completed.set(1, 'hidden')
  return `${distinct}|${active.next().value}|${active.next().done}|${done.next().done}`
}

function sharedSlots(): string {
  const object = {}
  const map = new Map<unknown, string>()
  const alias = map
  map.set(1, 'first').set('1', 'second').set(object, 'third')
  const iterator = map.values()
  const first = iterator.next().value
  alias.set(1, 'updated')
  alias.delete('1')
  alias.set('1', 'reinserted')
  const tail = [...iterator].join(',')
  alias.clear()
  alias.set(object, 'reset')
  const updated = new Map<number, string>()
  updated.set(1, 'a').set(2, 'b').set(3, 'c')
  const seen: string[] = []
  updated.forEach((value, key) => {
    seen.push(value)
    if (key === 1) {
      updated.delete(2)
      updated.set(3, 'updated').set(2, 'reinserted')
    }
  })
  return `${first}:${tail}:${map.get(1)}:${map.get(object)}:${map.size}:${seen.join(',')}`
}

function abruptEntry(): string {
  let trace = ''
  const entry = [0, 1]
  Object.defineProperty(entry, 0, { get() { trace += 'get'; throw new RangeError() } })
  function* pairs(): Generator<[number, number]> {
    try { yield entry as [number, number] }
    finally { trace += '/close' }
  }
  try { new Map(pairs()) }
  catch (error) { if (error instanceof RangeError) trace += '/caught' }
  return trace
}

function computedCollectionRead(): string {
  const set = new Set([1])
  let conversions = 0
  const key = {
    toString() {
      conversions++
      Object.setPrototypeOf(set, {
        get custom() { return this === (set as any) ? 'receiver' : 'wrong' },
      })
      return 'custom'
    },
  }
  const value = (set as any)[key as any]
  return [value, conversions].join('/')
}
