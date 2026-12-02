function* steps(): Generator<string, string, string | undefined> {
  outer: for (let start = yield 'start'; yield 'check'; yield 'increment') {
    let inner = 0
    while (inner < 2) {
      inner++
      const sent = yield (start ?? 'missing') + inner
      if (sent === 'again') {
        start = 'next'
        continue outer
      }
      if (sent === 'stop') break outer
      yield* ['delegated']
    }
  }
  do {
    var retained = yield 'body'
    if (retained === 'skip') continue
    yield retained ?? 'missing'
  } while (yield 'repeat')
  return retained ?? 'done'
}

function* longStretch(): Generator<number, number, undefined> {
  let result = 0
  for (let index = 0; index < 20000; index++) {
    result++
    if (index === 19999) yield result
  }
  return result + 1
}

export function generatorLoops(): string {
  const a = steps()
  const b = steps()
  const long = longStretch()
  const first = a.next().value + '/' + a.next('a').value + '/' + a.next('yes').value
  const independent = b.next().value + '/' + b.next('b').value + '/' + b.next('yes').value
  const middle = a.next('again').value + '/' + a.next().value + '/' + a.next('yes').value +
    '/' + a.next().value + '/' + a.next().value + '/' + a.next('stop').value
  const last = a.next('skip').value + '/' + a.next().value + '/' +
    long.next().value + '/' + long.next().value + '/' + b.next().value
  return first + '/' + independent + '/' + middle + '/' + last
}
