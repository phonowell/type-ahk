export function typedArrayElements(): string {
  const empty = new Uint8Array(0)
  const start = { valueOf() { throw new Error("unexpected conversion") } } as any
  if (empty.includes(1, start) || empty.indexOf(1, start) !== -1 || empty.lastIndexOf(1, start) !== -1) throw new Error("empty search")
  const inherited = Object.create(empty)
  let conversions = 0
  const numeric = { valueOf() { conversions++; return 1 } }
  if (!Reflect.set(inherited, '2', numeric) || Object.hasOwn(inherited, '2') ||
      !Reflect.set(inherited, '2', numeric, empty) || conversions !== 1) throw new Error('inherited typed index')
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

export function typedArrayOperations(): string {
  const words = new Uint16Array([3, 14, 1, 6, 1])
  const doubled = words.map((value, index, source) => {
    if (index === 0 && source === words) source[1] = 7
    return 2 * value
  })
  const numericSort = new Float64Array([NaN, 14, -0, 1, 0, -2]).toSorted()
  const bigSort = new BigInt64Array([2n, -25n, -1n, 9n]).sort()
  const callbackOrder: number[] = []
  words.forEach((value, index) => { callbackOrder.push(value + index) })
  const mutated = words.slice().fill(257, 2, -1).copyWithin(1, 2).reverse()
  const copied = words.with(-1, 65537).toReversed().sort((a, b) => b - a)
  const signedAndNaN = [Object.is(numericSort[1], -0), Object.is(numericSort[2], 0),
    numericSort.includes(NaN), numericSort.indexOf(NaN)]
  return [doubled.join(','), words.filter(value => value > 3).toString(), words.find(value => value >= 7),
    words.findLast(value => value > 1), words.findIndex(value => value === 1), words.findLastIndex(value => value === 1),
    words.every(value => value > 0), words.some(value => value > 10), words.lastIndexOf(1, -1), words.indexOf(14),
    words.reduce((sum, value) => sum + value), words.reduceRight((sum, value) => sum + value, ''),
    numericSort.join(','), bigSort.join(','), callbackOrder.join(','), mutated.join(','), copied.join(','), ...signedAndNaN].join('/')
}
