class Counter {
  static total = 1
  #private = 4n
  value = 7

  increment(): Counter {
    this.value++
    return this
  }

  step(): string {
    const before = (this.value)++
    const after = --this.value
    const privateBefore = this.#private--
    const privateAfter = ++this.#private
    return `${before},${after},${privateBefore},${privateAfter},${++Counter.total}`
  }
}

class Base {
  protected stored = 5
  get score(): number { return this.stored }
  set score(value: number) { this.stored = value + 10 }
}

class Derived extends Base {
  step(): string {
    const before = super.score++
    const after = ++super.score
    return `${before},${after},${this.stored}`
  }
}

export async function memberUpdates(): Promise<string> {
  let trace = ''
  let stored = 2
  const original = {
    get value(): number { trace += 'get/'; return stored },
    set value(value: number) { trace += `set-${value}/`; stored = value + 10 },
  }
  let target = original
  function receiver(): typeof original { trace += 'object/'; return target }
  function key(): 'value' { trace += 'key/'; return 'value' }
  async function replacement(): Promise<number> {
    trace += 'rhs/'
    target = { value: 99 }
    return 3
  }
  async function delayedKey(): Promise<'value'> { trace += 'await-key/'; return 'value' }

  const post = receiver()[key()]++
  const pre = ++receiver()[key()]
  const keep = receiver()[key()] ||= 100
  const changed = (receiver()[key()] += await replacement())
  const afterAwait = original[await delayedKey()]--
  const sparse = [1, , 3]
  const hole = sparse[1]!++
  const otherSparse = [1, , 3]
  const compoundHole = otherSparse[1]! += 1
  let fromHole = [0, , 0][1]!
  const oldHole = fromHole++
  let negativeZero = -0
  const oldZero = negativeZero++
  let large = 9007199254740992
  ++large
  const index = [5]
  const indexed = --index[0]!
  const pattern = /a/g
  pattern['lastIndex'] = 1
  const position = pattern['lastIndex']++
  const moved = pattern.lastIndex += 2
  const readOnly = { value: 1 }
  Object.defineProperty(readOnly, 'value', {
    get(): number { trace += 'readonly/'; return 1 },
  })
  try {
    readOnly.value++
  } catch {
    trace += 'rejected/'
  }
  let big = 2n
  const oldBig = big++
  const counter = new Counter().increment().step()
  const inherited = new Derived().step()
  const sparseCorrect = Number.isNaN(hole) && Number.isNaN(sparse[1]) && Number.isNaN(compoundHole) &&
    Number.isNaN(oldHole) && Number.isNaN(fromHole)
  const numberCorrect = Object.is(oldZero, -0) && negativeZero === 1 && large === 9007199254740992
  return `${counter}/${inherited}/${trace}${post},${pre},${keep},${changed},${afterAwait},${stored},${target.value}/` +
    `${sparseCorrect},${numberCorrect},${indexed},${position},${moved},${oldBig},${big}`
}
