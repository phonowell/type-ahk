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
    `${seen}/${key}/${value}/${defaultKey?.[1]}/${keyEdgeCases()}|${sharedSlots()}|${collectionIntrinsics()}|${arraySources()}|${overriddenMethods()}|${computedCollectionRead()}|${turnover()}|${directKeys()}|${mapLoops()}|${privateMapChecks()}`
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

function turnover(): string {
  const map = new Map<number, number>()
  const set = new Set<number>()
  for (let i = 0; i < 160; i++) {
    map.set(i, i)
    set.add(i)
  }
  const cursor = map.keys()
  for (let i = 0; i < 8; i++) cursor.next()
  let seen = ''
  set.forEach(value => {
    seen += value + ','
    if (value === 0 && set.size === 160) {
      for (let i = 0; i < 160; i++) {
        if (i === 3 || i === 10 || i === 159) continue
        map.delete(i)
        set.delete(i)
      }
      map.set(7, 1)
      set.add(0)
    }
  })
  const resumed = [cursor.next().value, cursor.next().value, cursor.next().value, cursor.next().done]
  map.clear()
  map.set(42, 9)
  const replace = () => {
    map.delete = () => false
    return 42
  }
  const removed = map.delete(replace())
  return seen + '/' + resumed.join(',') + '/' + cursor.next().done + '/' + removed + '/' + map.delete(42) + '/' + map.size
}

function directKeys(): string {
  const keys = [-0, '0', false, 'false', 1, '1', 1n, 1.25, NaN, Infinity,
    Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER + 1, -Number.MAX_SAFE_INTEGER, {}]
  const map = new Map<unknown, number>()
  for (let i = 0; i < keys.length; i++) map.set(keys[i], i)
  // Retain every key type while discarded entries force multiple compactions.
  for (let i = 0; i < 256; i++) {
    map.set(i + 100, i)
    map.delete(i + 100)
  }
  const trace: string[] = []
  const change = () => {
    trace.push('arg')
    map.set = () => { trace.push('override'); return map }
    return 0
  }
  map.set(change(), 90)
  map.set(1, 91)
  return [map.size, Object.is(map.keys().next().value, 0), trace.join(','), keys.map(k => map.get(k)).join(',')].join('/')
}

function mapLoops(): string {
  const keys = [1, 2, 3]
  const entries = new Map<number, number>()
  for (const key of keys) entries.set(key, key * 3)
  let sum = 0
  for (const key of keys) sum += entries.get(key)!
  const trace: number[] = [sum]
  const replace = {
    valueOf() {
      trace.push(7)
      entries.get = () => 100
      return 9
    },
  }
  entries.set(2, replace as unknown as number)
  for (const key of keys) sum += entries.get(key)!
  trace.push(sum)
  let reads = 0
  Object.defineProperty(entries, 'get', {
    get() { reads++; return (key: number) => key + reads },
  })
  const empty: number[] = []
  for (const key of empty) sum += entries.get(key)!
  trace.push(reads)
  for (const key of keys) sum += entries.get(key)!
  trace.push(sum, reads)
  const sparse = [1, 2, 3]
  delete sparse[1]
  const second = new Map<number, number>()
  for (const key of sparse) second.set(key, 1)
  trace.push(second.size)
  for (const key of keys) second.delete(key)
  trace.push(second.size)
  const special = new Map<number, number>([[0, 10], [1.5, 20], [1, 30], [NaN, 40], [Infinity, 50]])
  let folded = 0
  for (const k of [-0, 1, 1.5, NaN, Infinity]) folded += special.get(k)!
  trace.push(folded)
  for (const k of [0, 100, 1]) folded += special.get(k)!
  trace.push(Number.isNaN(folded) ? 1 : 0)
  return trace.join(',')
}

function privateTotals(input: number[]): number {
  const table = new Map<number, number>()
  const alias = table
  let total = 7
  for (const key of input) alias.set(key, key * 3)
  for (const key of input) total += table.get(key)!
  return total
}

function privateMapChecks(): string {
  const results = [roundedLookups([2, 2, 3, 4], [1, 2, 4, 4]), indexedTotals([1, -0, 1, 2], ['1', '0', '1', '2']),
    indexedTotals([1.25, NaN, Infinity, NaN], ['A', 'a', 'A', 'A']),
    indexedTotals([1, 2], ['a', 'b']), privateTotals([3, -0, 3, 4]), privateTotals([1.5, 2]), privateTotals([])]
  const source = [1, 2, 3]
  let reads = 0
  Object.defineProperty(source, '1', { get() { reads++; return 4 } })
  results.push(privateTotals(source), reads, indexedTotals(source, ['A', 'A', 'B', 'C']), reads)
  const old = Map.prototype.get
  try {
    Map.prototype.get = function () { return 11 } as any
    results.push(privateTotals([2, 5]))
  } finally {
    Map.prototype.get = old
  }
  return results.join(',')
}

function indexedTotals(numbers: number[], names: string[]): number {
  const table = new Map<number | string, number>()
  const alias = table
  let sum = 0
  for (let round = 0; round < 3; round++) {
    table.clear()
    for (let i = 0; i < 4; i++) {
      table.set(numbers[i]!, 5)
      alias.set(names[i]!, 7)
    }
    for (let i = 0; i < 4; i++) sum += table.get(numbers[i]!)! + alias.get(names[i]!)!
    for (let i = 0; i < 4; i += 2) table.delete(names[i]!)
    sum += alias.size
  }
  return sum
}

function roundedLookups(a: number[], b: number[]): number {
  const table = new Map<number, number>()
  let sum = 9007199254740992
  for (let r = 0; r < 5; r++) {
    table.clear()
    for (let i = 0; i < 4; i++) {
      table.set(a[i]!, 1)
      table.set(b[i]!, 3)
    }
    for (let i = 0; i < 4; i++) sum += table.get(a[i]!)!
    sum -= table.size
  }
  return sum
}
