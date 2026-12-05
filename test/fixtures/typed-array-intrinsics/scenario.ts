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
    sizeBefore, sizeAfter, rejectsMethod, localizedElements(shared.toLocaleString),
  ].join('/')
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
