export const binaryStorageConstructors = new Set(['ArrayBuffer', 'SharedArrayBuffer', 'DataView'])

export const dataViewTypes = new Map<string, [string, number]>([
  ['Int8', ['Char', 1]], ['Uint8', ['UChar', 1]],
  ['Int16', ['Short', 2]], ['Uint16', ['UShort', 2]],
  ['Int32', ['Int', 4]], ['Uint32', ['UInt', 4]],
  ['Float32', ['Float', 4]], ['Float64', ['Double', 8]],
  ['BigInt64', ['Int64', 8]], ['BigUint64', ['UInt64', 8]],
])

export const bufferMethods = new Map([
  ['slice', 'ts_runtime_ByteBuffer_Slice'],
  ['grow', 'ts_runtime_SharedArrayBuffer_Grow'],
  ['resize', 'ts_runtime_ArrayBuffer_Resize'],
  ['transfer', 'ts_runtime_ArrayBuffer_Transfer'],
  ['transferToFixedLength', 'ts_runtime_ArrayBuffer_TransferToFixedLength'],
])
