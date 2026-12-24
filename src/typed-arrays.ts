export const typedArrays = {
  Int8Array: { format: 'Char', bytes: 1, kind: 'integer' },
  Uint8Array: { format: 'UChar', bytes: 1, kind: 'integer' },
  Uint8ClampedArray: { format: 'UChar', bytes: 1, kind: 'clamped' },
  Int16Array: { format: 'Short', bytes: 2, kind: 'integer' },
  Uint16Array: { format: 'UShort', bytes: 2, kind: 'integer' },
  Int32Array: { format: 'Int', bytes: 4, kind: 'integer' },
  Uint32Array: { format: 'UInt', bytes: 4, kind: 'integer' },
  Float32Array: { format: 'Float', bytes: 4, kind: 'float' },
  Float64Array: { format: 'Double', bytes: 8, kind: 'float' },
  BigInt64Array: { format: 'Int64', bytes: 8, kind: 'big-signed' },
  BigUint64Array: { format: 'UInt64', bytes: 8, kind: 'big-unsigned' },
} as const

export const typedArrayOperations = new Set([
  'copyWithin', 'every', 'fill', 'filter', 'find', 'findIndex', 'findLast', 'findLastIndex', 'forEach',
  'includes', 'indexOf', 'join', 'lastIndexOf', 'map', 'reduce', 'reduceRight', 'reverse', 'some',
  'sort', 'toLocaleString', 'toReversed', 'toSorted', 'with',
])

export const typedArrayDirectMethods = new Map(
  ['at', 'entries', 'keys', 'set', 'slice', 'subarray', 'values'].map(key =>
    [key, 'ts_runtime_TypedArray_' + key[0]!.toUpperCase() + key.slice(1)] as const),
)
