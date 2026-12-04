export async function atomicWaits(): Promise<string> {
  const shared = new SharedArrayBuffer(16)
  const first = new Int32Array(shared, 4)
  const overlapping = new Int32Array(shared)
  first[0] = -1
  const mismatch = Atomics.wait(first, 0, 0)
  const timeout = Atomics.wait(first, 0, 0xffffffff, 0)
  const big = new BigInt64Array(shared, 8, 1)
  big[0] = -1n
  const bigint = Atomics.waitAsync(big, 0, (1n << 64n) - 1n, 0)
  const pendingA = Atomics.waitAsync(first, 0, -1)
  const pendingB = Atomics.waitAsync(first, 0, -1, 5000)
  const noNotify = Atomics.notify(overlapping, 0)
  const notifyA = Atomics.notify(overlapping, 1, 1)
  const notifyB = Atomics.notify(overlapping, 1)
  const resultA = await pendingA.value
  const resultB = await pendingB.value
  let invalid = false
  try { Atomics.wait(new Int32Array(1), 0, 0, 0) } catch (error) { invalid = error instanceof TypeError }
  return [mismatch, timeout, bigint.async, bigint.value, pendingA.async, pendingB.async,
    noNotify, notifyA, notifyB, resultA, resultB, invalid].join('/')
}
