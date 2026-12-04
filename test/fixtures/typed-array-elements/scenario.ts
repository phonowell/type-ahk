export function typedArrayElements(): string {
  const buffer = new ArrayBuffer(16)
  const words = new Uint16Array(buffer, 2, 4)
  words[0] = 65537
  words[1] = -2
  const slice = words.slice(0, 2)
  const shared = words.subarray(1, 3)
  shared[1] = 0x1234
  words.set(words.subarray(0, 3), 1)
  let alignment = false
  try { new Uint32Array(buffer, 1) } catch (error) { alignment = error instanceof RangeError }

  const signed = new BigInt64Array([-1n, (1n << 63n) + 1n])
  const unsigned = new BigUint64Array(signed.buffer)
  const view = new DataView(new ArrayBuffer(24))
  view.setBigInt64(1, -4n)
  view.setBigUint64(9, 18446744073709551617n, true)

  const formats = [
    new Int8Array([255])[0], new Int16Array([65534])[0],
    new Int32Array([4294967293])[0], new Uint32Array([-1])[0],
    new Float32Array([1 / 3])[0], new Float64Array([1 / 3])[0],
    Uint8ClampedArray.of(-1, 1.5, 2.5, 3.5, 256).at(3),
    Uint8Array.from([1, 2], x => x * 2)[1],
  ]
  return [Array.from(words).join(','), slice[1], shared[1], words.byteLength, words.byteOffset,
    words.length, words.BYTES_PER_ELEMENT, Uint16Array.BYTES_PER_ELEMENT, alignment,
    ArrayBuffer.isView(buffer), ArrayBuffer.isView(words), ArrayBuffer.isView(view), signed[1], unsigned[0],
    view.getBigInt64(1), view.getBigUint64(1), view.getBigUint64(9, true), ...formats].join('/')
}
