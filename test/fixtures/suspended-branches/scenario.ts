export async function asyncBranches(): Promise<string> {
  let trace = ''
  async function mark(label: string, value: number): Promise<number> {
    trace += label
    await Promise.resolve()
    return value
  }

  switch (1 + await mark('d', 1)) {
    case await mark('a', 1):
      trace += 'wrong'
      break
    case await mark('b', 2):
      const [shared]: [number | undefined] = [await mark('c', 8)]
      trace += shared
    default:
      trace += (shared ?? 0) + await mark('f', 1)
    case await mark('wrong', 3):
      trace += 'tail'
  }

  switch (await mark('s', 3)) {
    default:
      trace += 'wrong'
      break
    case await mark('m', 3):
      trace += 'match'
      break
  }

  outer: for (let index = 0; index < 4; index++) {
    block: {
      try {
        switch (await Promise.resolve(index)) {
          case 0: break block
          case 1: continue outer
          case 2: break outer
        }
      } finally {
        trace += await mark('x', index)
      }
      trace += 'wrong'
    }
    trace += 'block'
  }
  return trace
}

function* choose(): Generator<number, string, number> {
  let trace = ''
  outer: inner: {
    switch (yield 1) {
      case yield 2:
        trace += yield 3
        break outer
      default:
        trace += yield 4
      case yield 5:
        trace += yield 6
        break inner
    }
  }
  return trace
}

export function generatorBranches(): string {
  const match = choose()
  const missed = choose()
  return match.next().value + '/' + match.next(9).value + '/' + match.next(9).value + '/' + match.next(7).value +
    '/' + missed.next().value + '/' + missed.next(9).value + '/' + missed.next(8).value +
    '/' + missed.next(7).value + '/' + missed.next(4).value + '/' + missed.next(6).value
}
