export function bigIntegers(): string {
  const base = 20000000000000000000n
  const digits = 0x10n + 0b10n + 0o7n
  let computed = base * base + digits
  computed += 2n ** 12n
  const quotient = -computed / 7n
  const remainder = -computed % 7n
  const same = quotient * 7n + remainder === -computed
  const zero = base - base
  return `${computed}/${quotient}/${remainder}/${same}/${quotient < 0n}/${!zero}/${typeof computed}`
}
