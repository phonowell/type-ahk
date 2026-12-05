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
    rejectsCall, rejectsReceiver,
  ].join('/')
}
