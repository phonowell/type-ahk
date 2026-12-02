export function generators(): string {
  let trace = ''
  function* steps(start: string): Generator<string, string, string | undefined> {
    trace += start
    const replacement = yield start
    yield* ['2', '3']
    return replacement ?? 'missing'
  }
  function* wrapper(): Generator<string, string, string | undefined> {
    const result = yield* steps('z')
    return 'wrapped:' + result
  }
  const a = steps('a')
  const b = steps('b')
  const initial = trace
  const first = a.next()
  const second = b.next()
  const middle = a.next('end')
  a.next()
  const last = a.next()
  const completed = a.next()
  let iterated = ''
  const delegated = wrapper()
  for (const item of delegated) {
    iterated += item
    if (item === '2') break
  }
  return initial + '/' + trace + '/' + first.value + second.value + middle.value + '/' +
    last.value + '/' + (completed.done && delegated.next().done ? 'done' : 'wrong') + '/' + iterated
}
