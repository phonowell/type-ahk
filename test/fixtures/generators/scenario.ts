export function generators(): string {
  let reads = 0
  const item = { done: false as const, get value() { return ++reads } }
  const source = { [Symbol.iterator]() { return { next() { return item } } } }
  function* forward() { yield* source }
  const forwarded = forward().next()
  let trace = String(forwarded === item) + '/' + reads + '/' + forwarded.value + '/'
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
  function* computed(): Generator<string, string, string> {
    const record = {
      [yield 'method key']() { return 'method' },
      get [yield 'getter key']() { return 'getter' },
    } as Record<string, string | (() => string)>
    const run = record.run
    return (typeof run === 'function' ? run() : 'missing') + '/' + record.value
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
  const keys = computed()
  let immutable = false
  const named = function* self() {
    // @ts-expect-error Exercise the runtime assignment to the function's own name.
    self = 1
  }
  try { named().next() } catch (error) { immutable = error instanceof TypeError }
  return initial + '/' + trace + '/' + first.value + second.value + middle.value + '/' +
    last.value + '/' + (completed.done && delegated.next().done ? 'done' : 'wrong') + '/' + iterated +
    '/' + keys.next('unused').value + '/' + keys.next('run').value + '/' + keys.next('value').value + '/' + String(immutable)
}
