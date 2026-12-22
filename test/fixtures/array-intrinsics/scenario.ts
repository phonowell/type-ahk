function speciesAllocation(): string {
  function Result(this: { requested: number }, length: number) { this.requested = length }
  const items = [3, , 5]
  Object.defineProperty(items, 'constructor', { value: { [Symbol.species]: Result } })
  const mapped: any = items.map(value => (value ?? 0) * 2)
  const filtered: any = items.filter(value => value === 5)
  const flat: any = items.flat()
  const flatMap: any = items.flatMap(value => [value, value])
  const spreadable = { 0: 7, 2: 8, length: 3, [Symbol.isConcatSpreadable]: true }
  const concatenated: any = Array.prototype.concat.call(items, spreadable)
  const sliced: any = items.slice()
  const removed: any = items.splice(0, 2)
  const packed: any = Array.of.call(Result, 9, 10)
  const copied: any = Array.from.call(Result, { 1: 2, length: 2 }, value => value)
  const trace: string[] = []
  function IterableResult(this: { marker: number }) { trace.push('construct'); this.marker = 1 }
  const iterable = {
    get [Symbol.iterator]() {
      trace.push('lookup')
      return function* () { trace.push('iterate'); yield 11 }
    },
  }
  const iterated: any = Array.from.call(IterableResult, iterable, value => value)
  return [
    exposedResult(), mapped.requested, mapped[0], 1 in mapped, mapped[2], 'length' in mapped,
    filtered.requested, filtered[0], flat[1], flatMap[3],
    concatenated.requested, concatenated.length, concatenated[3], 4 in concatenated, concatenated[5],
    sliced.requested, sliced.length, 1 in sliced, removed.requested, removed.length, 1 in removed, items[0],
    packed.requested, packed.length, packed[1], copied.requested, copied.length, 0 in copied, copied[1],
    iterated.marker, iterated[0], iterated.length, trace.join(','),
  ].join('/')
}

export function arrayIntrinsics(): string {
  const constructor = Array
  const isArray = Array.isArray
  const of = Array.of
  const from = Array.from
  const sparse = new constructor(2)
  const element = constructor('2')
  const descriptor = Object.getOwnPropertyDescriptor(constructor, 'isArray')!
  const species = Object.getOwnPropertyDescriptor(constructor, Symbol.species)!
  function replace(): number[] {
    constructor.isArray = (_): _ is never[] => false
    return []
  }
  let rangeError = false
  try {
    new constructor(-1)
  } catch (error) {
    rangeError = error instanceof RangeError
  }
  try {
    return [
      Array === constructor, sparse.length, 0 in sparse, element.join(','),
      rangeError, of(3).join(','), from('ab').join(','),
      sparse instanceof constructor, Object.getPrototypeOf(sparse) === constructor.prototype,
      Array.prototype.constructor === constructor, isArray(Array.prototype),
      descriptor.value === isArray, isArray.name, isArray.length, of.length, from.length,
      descriptor.enumerable, descriptor.writable, descriptor.configurable,
      Array[Symbol.species] === constructor, species.get!.name, species.get!.length,
      species.get!.call(element) === element, species.set === undefined, species.enumerable, species.configurable,
      Array.isArray(replace()), constructor.isArray([]), isArray([]),
      speciesAllocation(),
    ].join('/')
  } finally {
    constructor.isArray = isArray
  }
}

function exposedResult(): string {
  const result: number[] = []
  function Expose() { return result }
  const source = [2, 3]
  Object.defineProperty(source, 'constructor', { value: { [Symbol.species]: Expose } })
  let seen = 0
  try {
    source.filter((value, index) => {
      if (index === 1) {
        seen = result[0]!
        Object.defineProperty(result, '1', { value: 99, configurable: false })
      }
      return value > 0
    })
  } catch (error) {
    return [error instanceof TypeError, seen, result.join(',')].join('/')
  }
  return 'missed exception'
}
