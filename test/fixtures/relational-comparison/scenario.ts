function less(left: unknown, right: unknown): boolean {
  // @ts-expect-error The runtime test accepts arbitrary operands.
  return left < right
}
function atMost(left: unknown, right: unknown): boolean {
  // @ts-expect-error The runtime test accepts arbitrary operands.
  return left <= right
}
function more(left: unknown, right: unknown): boolean {
  // @ts-expect-error The runtime test accepts arbitrary operands.
  return left > right
}
function atLeast(left: unknown, right: unknown): boolean {
  // @ts-expect-error The runtime test accepts arbitrary operands.
  return left >= right
}
function equal(left: unknown, right: unknown): boolean { return left == right }

let trace = ''
function operand(label: string, result: number) {
  trace += label + '/'
  return {
    [Symbol.toPrimitive](hint: string): number {
      trace += label + '-' + hint + '/'
      return result
    },
  }
}

export function relationalComparison(): string {
  trace = ''
  const strings = '10' < '2' && 'Z' < 'a' && '😀' < '\uE000' && 'ea' > 'e' &&
    less('', 'a') && atMost('', '') && !more('', '') &&
    less('a\u0000b', 'a\u0000c') && more('a\u0000', 'a') &&
    less('\uD800', '\uD800\uDC00') && atLeast('\uDC00', '\uD800') &&
    less({ [Symbol.toPrimitive]() { return 'a' } }, 'b')
  const numbers = less(' 12 ', 15) && atMost(false, null) && more(1, '0x0') &&
    atLeast(true, 1) && less(100, 'Infinity') && more(-100, '-Infinity')
  const unordered = !less(undefined, 0) && !atMost('bad', 0) &&
    !more(0, 'bad') && !atLeast(0n, 'bad')
  const exactPower = 1267650600228229401496703205376n
  const huge = more(exactPower + 1n, 1.2676506002282294e30) &&
    !less(exactPower, 1.2676506002282294e30) &&
    !more(exactPower, 1.2676506002282294e30) &&
    equal(exactPower, 1.2676506002282294e30)
  const mixed = less(5n, 5.5) && more(-5n, -5.5) && more(0n, -0.125) &&
    less(0n, 0.125) && more('0x20000000000001', 9007199254740992n) &&
    atLeast(5n, '5') && !atMost(5n, '5.0')
  const order = less(operand('left', 1), operand('right', 2)) &&
    more(operand('third', 3), operand('fourth', 2)) &&
    atMost(operand('fifth', 3), operand('sixth', 3)) &&
    atLeast(operand('seventh', 3), operand('last', 3))
  let value = 3
  function change(): number {
    value = 5
    return 4
  }
  const readBeforeCall = value < change()
  return `${trace}${strings}/${numbers}/${unordered}/${huge}/${mixed}/${order}/${readBeforeCall}`
}
