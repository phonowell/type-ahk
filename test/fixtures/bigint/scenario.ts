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
    `/${converted.join(',')}/${invalid.join(',')}`
}
