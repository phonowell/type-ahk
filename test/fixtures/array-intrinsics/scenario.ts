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
    ].join('/')
  } finally {
    constructor.isArray = isArray
  }
}
