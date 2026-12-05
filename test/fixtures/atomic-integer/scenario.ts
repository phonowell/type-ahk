export function atomicInteger(): string {
  const bytes = new Uint8Array(new SharedArrayBuffer(16), 2)
  const aliases = new Int8Array(bytes.buffer, 2)
  const stored = Atomics.store(bytes, 0, 511.9)
  const signed = Atomics.load(aliases, 0)
  const exchanged = Atomics.compareExchange(aliases, 0, 255, 126)
  const missed = Atomics.compareExchange(aliases, 0, 125, 12)
  const added = Atomics.add(aliases, 0, 2)
  const subtracted = Atomics.sub(aliases, 0, 1)
  const and = Atomics.and(bytes, 0, 15)
  const or = Atomics.or(bytes, 0, 32)
  const xor = Atomics.xor(bytes, 0, 15)
  const big = new BigUint64Array(1)
  const bigStored = Atomics.store(big, 0, -1n)
  const bigOld = Atomics.compareExchange(big, 0, -1n, 8n)
  const bigAdd = Atomics.add(big, 0, 8n)
  const bigExchange = Atomics.exchange(big, 0, 2147483648n)
  const large = new Uint32Array([0xffffffff])
  const largeOld = Atomics.xor(large, 0, -1)

  const shrinking = new ArrayBuffer(8, { maxByteLength: 12 })
  const view = new Int32Array(shrinking)
  const sideEffect = { valueOf() { shrinking.resize(4); return 1 } }
  let revalidated = false
  try { Atomics.add(view, 1, sideEffect as never) } catch (error) { revalidated = error instanceof TypeError }
  let typeRejected = false
  try { Atomics.load(new Uint8ClampedArray(2) as never, 0) } catch (error) { typeRejected = error instanceof TypeError }
  let rangeRejected = false
  try { Atomics.load(bytes, 99) } catch (error) { rangeRejected = error instanceof RangeError }
  const atomic = Atomics
  const load = atomic.load
  const descriptor = Object.getOwnPropertyDescriptor(atomic, 'compareExchange')!
  const size = { valueOf() { return 4 } }
  return [stored, signed, exchanged, missed, added, subtracted, and, or, xor, Atomics.load(aliases, 0),
    bigStored, bigOld, bigAdd, bigExchange, Atomics.load(big, 0), largeOld, Atomics.load(large, 0),
    revalidated, view[0], typeRejected, rangeRejected, atomic === Atomics, load.call(null, big, 0),
    load.name, load.length, descriptor.value.length, descriptor.writable, descriptor.enumerable,
    Object.prototype.toString.call(atomic), atomic.isLockFree(size as any), atomic.isLockFree(3)].join('/')
}
