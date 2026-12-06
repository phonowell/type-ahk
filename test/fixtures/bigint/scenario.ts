export function bigIntegers(): string {
  const base = 20000000000000000000n
  const digits = 0x10n + 0b10n + 0o7n
  let computed = base * base + digits
  computed += 2n ** 12n
  const quotient = -computed / 7n
  const remainder = -computed % 7n
  const same = quotient * 7n + remainder === -computed
  const zero = base - base
  const wide = (1n << 95n) | 5n
  const mask = (1n << 97n) | (1n << 95n) | 2n
  let assigned = wide
  assigned ^= mask
  assigned &= -3n
  assigned |= 8n
  assigned >>= 94n
  assigned <<= -1n
  const huge = 10n ** 20n
  const exactNumber = BigInt(1000000000000000100)
  const converted = [BigInt('  0xFF '), BigInt(true), BigInt(-0), exactNumber, BigInt(2 ** 160),
    BigInt.asIntN(8, 255n), BigInt.asUintN(8, -3n), BigInt.asIntN(1, 1n), BigInt.asIntN(0, -3n),
    BigInt.asUintN(65, -1n), BigInt.asIntN(1000, -3n)]
  const invalid = [() => BigInt(1.25), () => BigInt(Infinity), () => BigInt('1.2'),
    () => BigInt.asUintN(-1, 3n), () => BigInt.asIntN(0, 2 as never)].map(test => {
    try { test(); return 'accepted' }
    catch (error) { return error instanceof RangeError ? 'range' : error instanceof SyntaxError ? 'syntax' : 'type' }
  })
  return `${computed}/${quotient}/${remainder}/${same}/${quotient < 0n}/${!zero}/${typeof computed}` +
    `/${wide & mask}/${wide | mask}/${-wide ^ mask}/${-wide & -mask}/${-wide | -mask}/${~wide}/${~-wide}` +
    `/${-wide >> 94n}/${wide >> -3n}/${-wide >> huge}/${wide << -huge}/${assigned}` +
    `/${converted.join(',')}/${invalid.join(',')}/${intrinsics()}`
}

function intrinsics(): string {
  const Convert = BigInt
  const box = Object(255n)
  const signed = Convert.asIntN
  const print = 255n.toString
  const descriptor = Object.getOwnPropertyDescriptor(BigInt.prototype, 'valueOf')!
  const printLength = Object.getOwnPropertyDescriptor(print, 'length')!
  let type = false
  let radix = false
  let construct = false
  try { print.call(1 as any) } catch (error) { type = error instanceof TypeError }
  try { 5n.toString(1) } catch (error) { radix = error instanceof RangeError }
  try { new (Convert as any)(1) } catch (error) { construct = error instanceof TypeError }
  return [Convert === BigInt, Convert.name, Convert.length, Convert('42'), signed(8, 255n),
    BigInt.prototype.constructor === Convert, Object.getPrototypeOf(box) === BigInt.prototype,
    BigInt.prototype.valueOf.call(box), print.call(box, 16), (-255n).toString(2),
    (1295n).toString(36), descriptor.enumerable, printLength.value, printLength.writable,
    printLength.enumerable, printLength.configurable, Object.prototype.toString.call(box), type, radix, construct].join(',')
}
