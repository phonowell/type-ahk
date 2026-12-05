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
  ].join('|')
}
