import { BenchAssert, BenchNow, BenchReport, BenchSeed } from './clock.ahk'

const seed = BenchSeed()
const count = 8192
const records = new ArrayBuffer(count * 16 + 1)
const word = new DataView(records, 1)
const words = new Uint8Array(records)

function benchmark(label: string, width: number, littleEndian: boolean): void {
  let checksum = 0
  let expected = 0
  let index = 0
  const start = BenchNow()
  if (width === 2) {
    for (let i = 0; i < count; i++) {
      const value = (i + seed) & 65535
      word.setUint16(index, value, littleEndian)
      checksum += word.getUint16(index, littleEndian)
      expected += value
      index += 16
    }
  } else if (width === 4) {
    for (let i = 0; i < count; i++) {
      const value = (i + seed) * -179
      word.setInt32(index, value, littleEndian)
      checksum += word.getInt32(index, littleEndian)
      expected += value
      index += 16
    }
  } else {
    for (let i = 0; i < count; i++) {
      const value = (i + seed) * -1.125
      word.setFloat64(index, value, littleEndian)
      checksum += word.getFloat64(index, littleEndian)
      expected += value
      index += 16
    }
  }
  const end = BenchNow()
  const final = word.getUint8((count - 1) * 16)
  BenchAssert(checksum === expected && final === words[1 + (count - 1) * 16])
  BenchReport(label, end - start)
  BenchReport(label + '-checksum', checksum)
}

benchmark('uint16-be', 2, false)
benchmark('int32-be', 4, false)
benchmark('float64-be', 8, false)
benchmark('uint16-le', 2, true)
benchmark('int32-le', 4, true)
benchmark('float64-le', 8, true)
