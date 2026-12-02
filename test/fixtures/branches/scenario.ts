export function branches(): string {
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
  return trace + result
}
