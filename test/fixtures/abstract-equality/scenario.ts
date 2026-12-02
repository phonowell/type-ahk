function same(left: unknown, right: unknown): boolean { return left == right }
function different(left: unknown, right: unknown): boolean { return left != right }
function strict(left: unknown, right: unknown): boolean { return left === right }

let trace = ''

class Converted {
  value = 7
  valueOf(): number {
    trace += 'class/'
    return this.value
  }
}

export function abstractEquality(): string {
  trace = ''
  const record = {
    label: '12',
    [Symbol.toPrimitive](hint: string): string {
      trace += hint + '/'
      return this.label
    },
  }
  const fallback = {
    valueOf(): object {
      trace += 'valueOf/'
      return this
    },
    toString(): string {
      trace += 'toString/'
      return '4'
    },
  }
  let left = 8
  function right(): number {
    left = 9
    trace += 'right/'
    return 8
  }
  const order = left == right()
  const inferred = same(record, 12) && same(fallback, 4) && same('7', new Converted())
  const identity = same(record, record) && different(record, fallback) && !strict(record, 12)
  const arrays = same([], 0) && same([9], '9') && same([1, null, undefined], '1,,')
  const text = same('\uFEFF0b101', 5) && same('  -1e+2 ', -100) && same('0o11', 9) &&
    different('12oops', 12) && different('-0x01', -1) && different('1', '01')
  const primitive = same(false, ' ') && same(true, '1') && same(null, undefined) && different(null, 0) &&
    !strict(false, 0) && !strict(1, '1') && !strict('a', 'A')
  const integer = same(9007199254740993n, '0x20000000000001') &&
    same(-9007199254740992n, -9007199254740992) &&
    different(9007199254740993n, 9007199254740992) &&
    different(5n, '5.0') && different(5n, 5.1) && same(0n, '')
  return `${trace}${order}/${inferred}/${identity}/${arrays}/${text}/${primitive}/${integer}`
}
