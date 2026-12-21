{
  let called = false
  const invoke = () => Number({ valueOf() { called = true; return 1 } })
  invoke()
  if (!called) throw new Error('top-level block write')
}

const top: (() => number)[] = []
for (let number = 10; number < 12; number++) top.push(() => number)

function synchronous(): string {
  let probe: () => unknown = () => 1
  for (let item of (probe = (): string => typeof item, [1])) {
    if (item !== 1) throw new Error('iteration value')
  }
  let rejected = false
  try { probe() } catch (error) { rejected = error instanceof ReferenceError }
  if (!rejected) throw new Error('loop head binding')
  class Local {
    change() {
      // @ts-expect-error The inner class name is immutable.
      Local = 1
    }
  }
  try { new Local().change() } catch (error) { if (error instanceof TypeError) rejected = false }
  if (rejected) throw new Error('class name binding')
  const values: (() => number)[] = []
  const increments: (() => number)[] = []
  const setters: (() => void)[] = []
  let initial = (): number => -1
  for (let i = 0, init = () => i; i < 3; i++, increments.push(() => i)) {
    initial = init
    values.push(() => i)
    setters.push(() => { i += 10 })
    if (i === 0) continue
  }
  setters[0]!()
  const shared: (() => number)[] = []
  for (var index = 0; index < 2; index++) shared.push(() => index)
  const words: (() => string)[] = []
  for (const [word] of [['aa'], ['bb']]) words.push(() => word!)
  for (const key in { a: 1, b: 2 }) words.push(() => key)
  let row = 0
  outer: do {
    row++
    let rowLabel = 'row' + row
    words.push(() => rowLabel)
    while (row < 2) {
      rowLabel += '!'
      continue outer
    }
    break outer
  } while (row < 3)
  return initial() + '/' + values[0]!() + values[1]!() + values[2]!() + '/' +
    increments[0]!() + increments[1]!() + increments[2]!() + '/' + shared[0]!() + shared[1]!() +
    '/' + words[0]!() + words[1]!() + words[2]!() + words[3]!() + words[4]!() + words[5]!()
}

export async function loopClosures(): Promise<string> {
  const callbacks: (() => number)[] = []
  for (let i = 0; i < 2; i += await Promise.resolve(1)) {
    await Promise.resolve()
    callbacks.push(() => i)
  }
  function* produce(): Generator<() => number, () => number, undefined> {
    for (let j = 3; j < 5; j++) yield () => j
    return () => 9
  }
  const generator = produce()
  const first = generator.next().value
  const second = generator.next().value
  generator.next()
  const declared: (() => number)[] = []
  for (let index = 5; index < 7; index++) {
    declared.push(read)
    await Promise.resolve()
    const offset = 1
    function read() { return index + offset }
  }
  const independent: (() => number)[] = []
  for (let index = 0; index < 2; index++) {
    independent.push(same)
    function same() { return 1 }
  }
  return synchronous() + '/' + top[0]!() + top[1]!() + '/' +
    callbacks[0]!() + callbacks[1]!() + '/' + first() + second() + '/' +
    declared[0]!() + declared[1]!() + '/' + (independent[0] !== independent[1])
}
