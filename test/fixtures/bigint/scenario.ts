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
  return `${computed}/${quotient}/${remainder}/${same}/${quotient < 0n}/${!zero}/${typeof computed}` +
    `/${wide & mask}/${wide | mask}/${-wide ^ mask}/${-wide & -mask}/${-wide | -mask}/${~wide}/${~-wide}` +
    `/${-wide >> 94n}/${wide >> -3n}/${-wide >> huge}/${wide << -huge}/${assigned}`
}
