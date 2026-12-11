export function typedArrayIntrinsics(): string {
  const ByteArray = Uint8Array
  const DoubleArray = Float64Array
  const bytes = new ByteArray([8, 9])
  const doubles = DoubleArray.from([3, 4], value => value + 0.5)
  const shared = Object.getPrototypeOf(ByteArray.prototype)
  const getter = Object.getOwnPropertyDescriptor(shared, 'byteLength')!
  const size = Object.getOwnPropertyDescriptor(DoubleArray, 'BYTES_PER_ELEMENT')!
  let rejectsCall = false
  let rejectsReceiver = false
  try {
    ;(ByteArray as any)(2)
  } catch (failure: any) {
    rejectsCall = failure.constructor === TypeError
  }
  try {
    getter.get!.call({})
  } catch (failure: any) {
    rejectsReceiver = failure.constructor === TypeError
  }
  const map = bytes.map
  const mapped = map.call(bytes, (value: number) => value + 1) as Uint8Array
  const tag = Object.getOwnPropertyDescriptor(shared, Symbol.toStringTag)!.get!
  const receiver = bytes as any
  const grown = new Uint8Array([2, 3])
  const sizeBefore = (grown as any).length
  grown.buffer.transfer(0)
  const sizeAfter = (grown as any).length
  let rejectsMethod = false
  try {
    map.call({}, (value: number) => value)
  } catch (failure) {
    rejectsMethod = failure instanceof TypeError
  }
  return [
    ByteArray === Uint8Array, typeof ByteArray, ByteArray.name, ByteArray.length,
    bytes instanceof ByteArray, bytes[1], doubles[0], typeof Float64Array,
    (Uint8Array.of as unknown) === Float64Array.of, (Uint8Array.from as unknown) === Float64Array.from,
    ByteArray['of'](2, 3)[1], size.value, size.configurable, size.writable,
    Object.getPrototypeOf(doubles) === DoubleArray.prototype,
    Object.getPrototypeOf(DoubleArray.prototype) === shared,
    Object.getPrototypeOf(ByteArray) === Object.getPrototypeOf(DoubleArray),
    ByteArray.prototype.constructor === ByteArray,
    getter.get!.name, getter.get!.call(doubles), getter.enumerable, getter.configurable,
    rejectsCall, rejectsReceiver, map === shared.map, map === receiver.map,
    mapped[0], tag.call(bytes), tag.call({}) === undefined,
    shared.values === shared[Symbol.iterator], receiver[Symbol.toStringTag],
    sizeBefore, sizeAfter, rejectsMethod, localizedElements(shared.toLocaleString), customAllocation(), nativeInheritance(),
  ].join('/')
}

function nativeInheritance(): string {
  const Parent = Uint8Array
  class Bytes extends Parent {}
  class NestedBytes extends Bytes {}
  const bytes = NestedBytes.of(4, 5)
  const mapped = bytes.map(value => value * 2)
  const reflected = Reflect.construct(Parent, [[2, 3]], NestedBytes) as Uint8Array
  class Storage extends ArrayBuffer {}
  class View extends DataView<ArrayBuffer> {}
  const store = new Storage(8)
  const view = new View(store, 2)
  view.setUint8(0, 12)
  class Dictionary extends Map<string, number> {}
  const dictionary = new Dictionary([['amount', 7]])
  class Membership extends Set<number> {}
  const membership = new Membership([3, 4])
  return [Object.getPrototypeOf(Bytes) === Parent, Object.getPrototypeOf(Bytes.prototype) === Parent.prototype,
    Object.getPrototypeOf(bytes) === NestedBytes.prototype, bytes.constructor === NestedBytes,
    mapped instanceof NestedBytes, mapped[1], reflected instanceof NestedBytes, reflected[0],
    Object.getPrototypeOf(Storage.prototype) === ArrayBuffer.prototype, view.buffer === store, view.getUint8(0),
    Object.getPrototypeOf(Dictionary) === Map, dictionary.get('amount'), membership.has(4)].join(':')
}

function customAllocation(): string {
  function Wider(length: number) { return new Float64Array(length + 1) }
  const source = new Uint8Array([2, 4, 6])
  Object.defineProperty(source, 'constructor', { value: { [Symbol.species]: Wider }, configurable: true })
  const mapped = source.map(value => value + 0.5)
  const filtered = source.filter(value => value > 2)
  const sliced = source.slice(1)
  const reversed = source.toReversed()
  const made: any = (Uint8Array.of as any).call(Wider, 1.5, 2.5)
  const trace: string[] = []
  function WithTrace(length: number) {
    trace.push('construct')
    return new Uint8Array(length)
  }
  const arrayLike = { length: 1, get 0() { trace.push('read'); return 11 } }
  const from: any = (Uint8Array.from as any).call(WithTrace, arrayLike, (value: number) => {
    trace.push('map')
    return value + 1
  })
  function View(buffer: ArrayBuffer, offset: number, count: number) {
    trace.push(String(offset), String(count))
    return new Uint8Array(buffer, offset, count)
  }
  Object.defineProperty(source, 'constructor', { value: { [Symbol.species]: View } })
  const subarray = source.subarray(1)
  subarray[0] = 9
  let rejected = false
  function WrongKind(length: number) { return new BigInt64Array(length) }
  Object.defineProperty(source, 'constructor', { value: { [Symbol.species]: WrongKind } })
  try { source.slice() } catch (error) { rejected = error instanceof TypeError }
  const Abstract = Object.getPrototypeOf(Uint8Array)
  let abstractRejected = false
  const iterable = { get [Symbol.iterator]() { trace.push('get iterator'); return [1][Symbol.iterator] } }
  try { Abstract.from(iterable) } catch (error) { abstractRejected = error instanceof TypeError }
  return [mapped instanceof Float64Array, mapped.length, mapped[0], filtered.length, filtered[1], sliced[0],
    reversed instanceof Uint8Array, reversed.length, made.length, made[1], from[0], source[1], rejected,
    abstractRejected, trace.join(',')].join(':')
}

function localizedElements(localeString: (...args: any[]) => string): string {
  let rejectsReceiver = false
  let rejectsDetached = false
  const detached = new Uint8Array([1])
  detached.buffer.transfer(0)
  try { localeString.call([1, 2]) } catch (error) { rejectsReceiver = error instanceof TypeError }
  try { localeString.call(detached) } catch (error) { rejectsDetached = error instanceof TypeError }
  return [localeString.length, rejectsReceiver, rejectsDetached, new Uint16Array([1000, 20]).toLocaleString('en-US'),
    new BigInt64Array([1234n]).toLocaleString('en-US')].join(':')
}
