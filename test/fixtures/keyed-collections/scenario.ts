export function keyedCollections(): string {
  const item = {}
  const mark = Symbol('mark')
  const map = new Map<unknown, string>([[-0, 'zero'], [NaN, 'nan'], [item, 'object'], [mark, 'symbol']])
  const iterator = map.entries()
  const first = iterator.next().value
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
  return `${normalizedZero}/${caseOrder}/${map.get(0)}/${map.get(NaN)}/${map.size}/${removed}/${tail}` +
    `${seen}/${key}/${value}/${defaultKey?.[1]}`
}
