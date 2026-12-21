export function branches(): string {
  debugger
  let trace = ''
  function key(letter: string): string {
    trace += letter
    return letter
  }
  outer: for (let i = 0; i < 3; i++) {
    switch (i === 0 ? key('x') : key('y')) {
      case key('x'):
        trace += 'A'
      default:
        trace += 'D'
      case key('y'):
        trace += 'B'
        if (i === 0) continue
        if (i === 1) continue outer
        break
    }
    trace += 'Z'
  }
  exit: {
    while (true) {
      trace += '!'
      break exit
    }
    trace += '?'
  }
  function finish(): string {
    try {
      try {
        throw 'e'
      } catch (error) {
        throw error
      } finally {
        trace += 'f'
      }
    } catch (error) {
      return error as string
    } finally {
      trace += 'g'
    }
  }
  const result = finish()
  try {
    throw 8
  } catch {
    trace += 'h'
  }
  let round = 0
  while (round < 2) {
    try {
      round++
      continue
    } finally {
      trace += 'i'
    }
  }
  outer: for (let n = 0; n < 3; n++) {
    try {
      throw 'discard'
    } finally {
      if (n === 0) continue outer
      break outer
    }
  }
  function override(flag: boolean): string {
    try {
      return key('p')
    } finally {
      if (flag) return 'q'
    }
  }
  const saved = override(false) + override(true)
  return saved + trace + result + '/' + errors() + '/' + match(0) + match(false) + match('0') + match(NaN) + match(null)
}

function match(value: string | number | boolean | null): string {
  switch (value) {
    case false: return 'b'
    case '0': return 's'
    case 0: return 'n'
    case null: return 'l'
    case NaN: return 'unexpected'
    default: return '?'
  }
}

function errors(): string {
  const inner = new Error('cause')
  const outer = new TypeError('bad input', { cause: inner })
  let result = ''
  try {
    throw outer
  } catch (error) {
    if (error instanceof TypeError && error instanceof Error) {
      const cause = error.cause
      const same = error === outer && cause === inner
      error.message += '!'
      result = `${same}/${error.name}/${error.toString()}`
    }
  }
  const range = RangeError('bounds')
  range.name = 'Limit'
  const structural: Error = { name: 'metadata', message: 'value' }
  return `${result}/${range instanceof RangeError}/${new SyntaxError().name}/${range.toString()}/${structural.message}`
}
