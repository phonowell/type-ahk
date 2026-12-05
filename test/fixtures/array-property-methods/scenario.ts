export function arrayPropertyMethods(): string {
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
  return [
    mapped.join(','), visited.join(','), found, visitedSearch.join(','), sliced.join(','), 0 in sliced,
    filtered.join(','), folded, first, second, done, stillDone, inherited.join(','),
    Array.prototype.values === Array.prototype[Symbol.iterator], Array.prototype.map.length,
    values.reduceRight((left, right) => left! - right!, 10),
  ].join('|')
}
