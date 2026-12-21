export function arrayPropertyMethods(): string {
  const input = [1, 2, 3]
  const cursor = input.values()
  const wrapped = { [Symbol.iterator]() { return cursor } }
  const snapshot = Array.from(wrapped)
  input.push(4)
  if (!cursor.next().done || snapshot.join() !== '1,2,3' || Array.from(wrapped).length) throw new Error('iterator exhaustion')
  const partial = input.values()
  partial.next()
  if (Array.from(partial).join() !== '2,3,4') throw new Error('partial iterator')
  const floats = new Float64Array([1, -0, 3.5, 127])
  if (!Object.is(floats[1], -0) || floats[2] !== 3.5 || floats[3] !== 127) throw new Error('typed conversion')
  let nested = false
  let nestedKey = -1
  const keys: ArrayIterator<number> = Array.prototype.keys.call({ get length() {
    if (!nested) { nested = true; nestedKey = keys.next().value! }
    return 2
  } })
  if (keys.next().value !== 0 || nestedKey !== 0 || keys.next().value !== 1) throw new Error('reentrant iterator')
  const localized = [{ toLocaleString() { return "custom" } }, null, undefined].toLocaleString()
  if (localized !== "custom,," || Array.prototype.flat.length !== 0) throw new Error("array method contract")
  const source = { 0: 'a', 2: 'b', length: 3 }
  const visited: string[] = []
  const callbacks = { tag: 'R' }
  const mapped = Array.prototype.map.call(source, function (this: typeof callbacks, value, index, receiver) {
    visited.push(this.tag + index + String(Object.is(receiver, source)))
    return String(value).toUpperCase()
  }, callbacks)
  const visitedSearch: string[] = []
  const found = Array.prototype.find.call(source, (value, index) => {
    visitedSearch.push(String(index))
    return value === 'b'
  })
  const sliced = Array.prototype.slice.call(source, 1)
  const filtered = Array.prototype.filter.call('abc', value => value !== 'b')
  const folded = Array.prototype.reduce.call(source, (left, right) => left + right, '')
  const iteratorSource = { 0: 'X', 1: 'Y', length: 1 }
  const iterator = Array.prototype.entries.call(iteratorSource)
  const first = iterator.next().value
  iteratorSource.length = 2
  const second = iterator.next().value
  const done = iterator.next().done
  iteratorSource.length = 3
  const stillDone = iterator.next().done
  const values = [4, , 6]
  Object.defineProperty(Array.prototype, '1', { value: 5, configurable: true, writable: true })
  const inherited = [values[1], 1 in values, values.map(value => value! + 1).join(',')]
  delete (Array.prototype as any)[1]
  const changed = [1, 2, 3, 4, 5] as (number | undefined)[]
  const alias = changed
  const visits: string[] = []
  const result = changed.map((value, index) => {
    visits.push(index + ':' + String(value))
    if (index === 0) {
      delete alias[1]
      Object.defineProperty(alias, '2', { configurable: true, get() { return 30 } })
      alias[3] = undefined
      alias.length = 4
    }
    return value
  })
  const foldSource = new Array<number>(4)
  foldSource[1] = 10
  foldSource[3] = 20
  const fold = foldSource.reduce((sum, value, index, items) => {
    items.push(100)
    visits.push('fold:' + index)
    return sum + value
  })
  const liveSlice = [1, 2, 3] as (number | undefined)[]
  let reads = 0
  Object.defineProperty(liveSlice, '0', { get() {
    reads++
    delete liveSlice[1]
    return 8
  } })
  liveSlice[2] = undefined
  const copied = liveSlice.slice()
  const ordinary = [10, , 30]
  ordinary[-0] = 11
  ordinary[-1] = 40
  ordinary[0.5] = 50
  const indexed = [ordinary[-0], ordinary[1], ordinary[-1], ordinary[0.5], ordinary[4294967295]]
  const labeled: number[] & { label?: number; read?: () => number } = [2]
  labeled.label = 3
  labeled.label += 1
  labeled.read = function (this: typeof labeled) { return this.label! + this[0]! }
  const label = labeled.read()
  const hole = new Array<number>(1)
  let inheritedWrite = 0
  Object.defineProperty(Array.prototype, '0', { configurable: true,
    set(value: number) { inheritedWrite = value } })
  try {
    hole[0] = 90
  } finally {
    delete (Array.prototype as any)[0]
  }
  return [
    mapped.join(','), visited.join(','), found, visitedSearch.join(','), sliced.join(','), 0 in sliced,
    filtered.join(','), folded, first, second, done, stillDone, inherited.join(','),
    Array.prototype.values === Array.prototype[Symbol.iterator], Array.prototype.map.length,
    values.reduceRight((left, right) => left! - right!, 10),
    visits.join(','), 1 in result, 3 in result, fold,
    reads, copied[0], 1 in copied, 2 in copied, indexed.join(','), inheritedWrite, 0 in hole, label,
  ].join('|')
}
