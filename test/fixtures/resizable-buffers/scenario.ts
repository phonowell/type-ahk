export function resizableBuffers(): string {
  const target = Object.defineProperty(function () {}.bind(null), 'prototype', {
    get() { throw new Error('premature prototype read') },
  })
  for (const ctor of [ArrayBuffer, SharedArrayBuffer]) {
    try {
      Reflect.construct(ctor, [4, { maxByteLength: 2 }], target)
      throw new Error('missing length check')
    } catch (error) {
      if (!(error instanceof RangeError)) throw error
    }
  }
  const source = new ArrayBuffer(8, { maxByteLength: 16 })
  const whole = new Uint8Array(source)
  const lengthTracking = new Uint16Array(source, 2)
  const subTracking = lengthTracking.subarray(1)
  const fixed = new Uint8Array(source, 2, 3)
  const view = new DataView(source, 2, 3)
  const trackingView = new DataView(source, 2)
  whole.set([1, 2, 3, 4, 5, 6, 7, 8])
  const before = [source.resizable, source.maxByteLength, fixed.length, lengthTracking.length, trackingView.byteLength].join(',')
  source.resize(4)
  let viewBounds = false
  let typedBounds = false
  try { view.getUint8(0) } catch (error) { viewBounds = error instanceof TypeError }
  try { fixed.at(0) } catch (error) { typedBounds = error instanceof TypeError }
  const shrunk = [whole.join(','), fixed[0], fixed.byteOffset, lengthTracking.length, trackingView.byteLength,
    subTracking.length, viewBounds, typedBounds].join('/')
  source.resize(11)
  const grown = [whole.join(','), fixed.length, fixed[2], lengthTracking.length, trackingView.byteLength,
    subTracking.length, view.getUint8(0), view.byteOffset].join('/')
  const copied = source.slice(1, 5)
  const transferred = source.transfer(9)
  let detachedAccess = false
  try { trackingView.getUint8(0) } catch (error) { detachedAccess = error instanceof TypeError }
  const detached = [source.detached, source.byteLength, source.maxByteLength, fixed.length, whole.length, detachedAccess].join(',')
  const fixedCopy = transferred.transferToFixedLength(13)
  let rejected = false
  try { fixedCopy.resize(8) } catch (error) { rejected = error instanceof TypeError }
  const shared = new SharedArrayBuffer(3, { maxByteLength: 10 })
  const sharedBytes = new Uint8Array(shared)
  sharedBytes[1] = 95
  shared.grow(6)
  let rejectedShrink = false
  try { shared.grow(2) } catch (error) { rejectedShrink = error instanceof RangeError }
  return [before, shrunk, grown, detached, copied.resizable, new Uint8Array(copied).join(','),
    transferred.detached, fixedCopy.resizable, fixedCopy.maxByteLength, new Uint8Array(fixedCopy).join(','), rejected,
    shared.growable, shared.maxByteLength, sharedBytes.join(','), rejectedShrink, resizedDuringOperation()].join('|')
}

function resizedDuringOperation(): string {
  const buffer = new ArrayBuffer(4, { maxByteLength: 8 })
  const bytes = new Uint8Array(buffer)
  bytes.set([1, 2, 3, 4])
  const index = { valueOf() { buffer.resize(2); return -1 } } as unknown as number
  const missing = bytes.at(index)
  buffer.resize(4)
  const from = { valueOf() { buffer.resize(1); return 0 } } as unknown as number
  const absent = undefined as unknown as number
  const found = bytes.indexOf(absent, from)
  buffer.resize(4)
  const included = bytes.includes(absent, from)
  buffer.resize(4)
  const fixed = new Uint8Array(buffer, 0, 4)
  const shrink = { valueOf() { buffer.resize(1); return 0 } } as unknown as number
  let copy = ''
  try { fixed.copyWithin(shrink, 1) } catch (error) { copy = (error as Error).name }
  buffer.resize(4)
  const empty = fixed.copyWithin(shrink, 1, 1) === fixed
  buffer.resize(4)
  let fill = ''
  try { fixed.fill(9, shrink, 0) } catch (error) { fill = (error as Error).name }
  buffer.resize(4)
  const trace: string[] = []
  const source = new Proxy({ 0: 7, 1: 8, length: 2 }, {
    get(target, key, receiver) { trace.push(String(key)); return Reflect.get(target, key, receiver) },
  })
  bytes.set(source, 1)
  const written = bytes.join(',')
  const sharedToString = bytes.toString === Array.prototype.toString
  Object.defineProperty(bytes, 'join', { value: () => 'custom' })
  const joined = bytes.toString()
  const nonCallable = Array.prototype.toString.call({ join: 42 })
  return [missing === undefined, found, included, copy, empty, fill, written, trace.join(','),
    sharedToString, joined, nonCallable].join(':')
}
