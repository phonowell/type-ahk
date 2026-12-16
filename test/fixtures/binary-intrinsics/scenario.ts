export function binaryIntrinsics(): string {
  const BufferType = ArrayBuffer
  const SharedType = SharedArrayBuffer
  const ViewType = DataView
  const buffer = Reflect.construct(BufferType, [4])
  const shared = new SharedType(2, { maxByteLength: 4 })
  const view = new ViewType(buffer, 1)
  const set = DataView.prototype.setUint8
  const get = view.getUint8
  set.call(view, 0, 87)
  SharedArrayBuffer.prototype.grow.call(shared, 3)
  const getLength = Object.getOwnPropertyDescriptor(BufferType.prototype, 'byteLength')!.get!
  const isView = BufferType.isView
  let wrongBrand = false
  let needsNew = false
  try {
    get.call(buffer, 0)
  } catch (error) {
    wrongBrand = error instanceof TypeError
  }
  try {
    ;(BufferType as any)(4)
  } catch (error) {
    needsNew = error instanceof TypeError
  }
  const prospective = buffer as ArrayBuffer & { transferWithCustomOptions?: (length: number) => ArrayBuffer }
  let checkedArgs = 0
  const skipped = prospective.transferWithCustomOptions?.(++checkedArgs)
  let missingMethod = false
  try {
    prospective.transferWithCustomOptions!(1)
  } catch (error) {
    missingMethod = error instanceof TypeError
  }
  return [
    BufferType === ArrayBuffer, BufferType.name, BufferType.length,
    BufferType[Symbol.species] === BufferType, SharedType[Symbol.species] === SharedType,
    Object.getPrototypeOf(buffer) === ArrayBuffer.prototype,
    Object.getPrototypeOf(shared) === SharedType.prototype, Object.getPrototypeOf(view) === ViewType.prototype,
    get === ViewType.prototype.getUint8, get.call(view, 0), getLength.call(buffer),
    ArrayBuffer.prototype.slice.call(buffer, 1, 2).byteLength, shared.byteLength,
    isView(view), isView(new Uint8Array(2)), isView(buffer), wrongBrand, needsNew, skipped === undefined, checkedArgs, missingMethod,
    customBufferAllocation(), dataViewValidation(),
  ].join('|')
}

function customBufferAllocation(): string {
  const buffer = new ArrayBuffer(4, { maxByteLength: 8 })
  const data = new Uint8Array(buffer)
  data.set([1, 2, 3, 4])
  function Allocate(length: number) {
    buffer.resize(2)
    return new ArrayBuffer(length + 1)
  }
  Object.defineProperty(buffer, 'constructor', { value: { [Symbol.species]: Allocate }, configurable: true })
  const result = buffer.slice(1)
  const copy = new Uint8Array(result)
  let rejected = false
  function WrongBrand(length: number) { return new ArrayBuffer(length) }
  const shared = new SharedArrayBuffer(2)
  Object.defineProperty(shared, 'constructor', { value: { [Symbol.species]: WrongBrand } })
  try { shared.slice() } catch (error) { rejected = error instanceof TypeError }
  const transferred = buffer.transfer(3)
  return [result.byteLength, copy[0], copy[1], buffer.detached, transferred.byteLength, rejected].join('/')
}

function dataViewValidation(): string {
  const buffer = new ArrayBuffer(8)
  const view = new DataView(buffer)
  let conversions = 0
  const poisoned = { valueOf() { conversions++; return 1 } } as unknown as number
  const errors: string[] = []
  for (const index of [-1.5, -1, -Infinity, Infinity]) {
    try { view.setInt32(index, poisoned) } catch (error) { errors.push((error as Error).name) }
  }
  const afterInvalid = conversions
  let range = ''
  try { view.setInt32(8, poisoned) } catch (error) { range = (error as Error).name }
  const afterBounds = conversions
  view.setInt32(0, 7)
  const afterValid = conversions
  const detached = new ArrayBuffer(8)
  const detachedView = new DataView(detached)
  detached.transfer(8)
  const detachedErrors: string[] = []
  for (const index of [Infinity, 0]) {
    try { detachedView.setInt32(index, poisoned) } catch (error) { detachedErrors.push((error as Error).name) }
  }
  const afterDetached = conversions
  return [errors.join(','), afterInvalid, range, afterBounds, afterValid, view.getInt32(0),
    detachedErrors.join(','), afterDetached].join('/')
}
