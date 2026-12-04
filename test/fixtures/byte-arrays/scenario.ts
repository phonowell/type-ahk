export function byteArrays(): string {
  const storage = new ArrayBuffer(6)
  const bytes = new Uint8Array(storage, 1, 4)
  bytes.set([257.9, -1, NaN, 14])
  bytes[1]!++
  bytes[11] = 42
  const initial = [...bytes].reduce((sum, byte) => sum + byte, 0)
  const view = bytes.subarray(-3, -1)
  const copy = view.slice()
  view[0] = 5
  bytes.set(bytes.subarray(0, 3), 1)
  const full = new Uint8Array(storage)
  const shared = new Uint8Array(new SharedArrayBuffer(2))
  shared.set({ 0: 14, 1: 8, length: 2 })
  let rangeError = false
  try {
    new Uint8Array(storage, 5, 2)
  } catch (error) {
    rangeError = error instanceof RangeError
  }
  let iteration = ''
  for (const [index, byte] of bytes.entries()) iteration += `${index}:${byte},`
  return `${initial}/${iteration}/${view.buffer === bytes.buffer}/${copy[0]}/${full[2]}/${bytes[11]}/` +
    `${shared.at(-1)}/${bytes.at(-1)}/${bytes.byteLength}/${view.byteOffset}/${storage.slice(-2).byteLength}/` +
    `${rangeError}/${bytes instanceof Uint8Array}/${storage instanceof ArrayBuffer}`
}
