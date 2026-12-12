let trace = ''

class Cursor {
  index = 0

  next(): IteratorResult<string, string> {
    if (this.index === 2) return { done: true, value: 'end' }
    this.index += 1
    return { done: false, value: 'c' + this.index }
  }

  return(): IteratorResult<string, string> {
    trace += 'close-class/'
    throw 'close error'
  }
}

class Collection {
  [Symbol.iterator](): Iterator<string, string, undefined> {
    return new Cursor()
  }
}

export async function iterationProtocols(): Promise<string> {
  trace = ''

  const record = {
    prefix: 'r',
    [Symbol.iterator](): Iterator<string, string, undefined> {
      let index = 0
      const text = this.prefix
      return {
        get next() {
          trace += 'read-next/'
          return (): IteratorResult<string, string> =>
            index === 2 ? { done: true, value: 'end' } : { done: false, value: text + ++index }
        },
        return(): IteratorResult<string, string> {
          trace += 'close-record/'
          return { done: true, value: 'closed' }
        },
      }
    },
  }
  for (const key in record) trace += key + '/'
  for (const item of record) trace += item + '/'
  try {
    for (const item of new Collection()) {
      trace += item + '/'
      throw 'body error'
    }
  } catch (error) {
    trace += (error as string) + '/'
  }
  for await (const item of record) {
    trace += item + '/'
    break
  }

  const asyncRecord = {
    prefix: 'a',
    [Symbol.asyncIterator](): AsyncIterator<string, string, undefined> {
      const text = this.prefix
      let index = 0
      return {
        async next(): Promise<IteratorResult<string, string>> {
          await Promise.resolve()
          return index === 2 ? { done: true, value: 'end' } : { done: false, value: text + ++index }
        },
        async return(): Promise<IteratorResult<string, string>> {
          await Promise.resolve()
          trace += 'close-async/'
          return { done: true, value: 'closed' }
        },
      }
    },
  }
  for await (const item of asyncRecord) {
    trace += item + '/'
    break
  }
  function* delegateSync(): Generator<string, string, undefined> {
    return yield* record
  }
  async function* delegateAsync(): AsyncGenerator<string, string, undefined> {
    return yield* asyncRecord
  }
  const sync = delegateSync()
  trace += sync.next().value + '/' + sync.next().value + '/' + sync.next().value + '/'
  const async = delegateAsync()
  const first = await async.next()
  const closed = await async.return('discarded')
  const guarded = {
    [Symbol.iterator](): Iterator<string, string, undefined> {
      let finished = false
      return {
        next(): IteratorResult<string, string> {
          if (!finished) {
            finished = true
            trace += 'spread/'
            return { done: false, value: 'spread-value' }
          }
          return {
            done: true,
            get value(): string {
              throw 'completed value read'
            },
          }
        },
      }
    },
  }
  function later(): string {
    trace += 'later/'
    return 'last'
  }
  function receive(...items: string[]): string {
    return items[0]! + '/' + items[1]!
  }
  const spread = [...'a😀', ...guarded, later()]
  const args = receive(...guarded, later())
  return trace + first.value + '/' + closed.value + '/' + spread[1]! + '/' + spread[2]! + '/' + args + '/' + builtInFactories()
}

function builtInFactories(): string {
  const array = [1, 2]
  Object.defineProperty(array, Symbol.iterator, {
    configurable: true,
    *value() { yield 42 },
  })
  const [head] = array
  function* delegate() { yield* array }
  const text = new String('ab') as unknown as Iterable<string>
  Object.defineProperty(text, Symbol.iterator, { *value() { yield 'override' } })
  const [letter] = text
  let closed = 0
  const empty = {
    [Symbol.iterator]() {
      return { next: 0, return() { closed += 1; return {} } }
    },
  } as unknown as Iterable<number>
  const [] = empty
  let failed = false
  try { const [value] = empty; void value } catch (error) { failed = error instanceof TypeError }
  const badValue = {
    [Symbol.iterator]() {
      return {
        next() { return { done: false, get value(): number { throw 'value' } } },
        return() { closed += 10; return {} },
      }
    },
  } as Iterable<number>
  let valueError = ''
  try { for (const value of badValue) void value } catch (error) { valueError = String(error) }
  function read(first: number, ...rest: number[]) { return [first, rest.length].join(':') }
  const pushed = [0]
  pushed.push(...array)
  return [head, delegate().next().value, letter, closed, failed, [...array].join(':'), read(...[0, ...array]), pushed.join(':'), valueError, iteratorReflection()].join(',')
}

function iteratorReflection(): string {
  const array = [7].values()
  const bytes = new Uint8Array([9]).values()
  const text = 'a'[Symbol.iterator]()
  const map = new Map([[1, 2]]).entries()
  const set = new Set([3]).values()
  const regexp = 'a'.matchAll(/a/g)
  const proto = Object.getPrototypeOf(array)
  const shared = Object.getPrototypeOf(proto)
  function* sync() {}
  async function* asynchronous() {}
  const asyncPrototype = Object.getPrototypeOf(Object.getPrototypeOf(Object.getPrototypeOf(asynchronous())))
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'next')!
  const borrowed = Reflect.apply(descriptor.value, bytes, []) as IteratorResult<number>
  const result = array.next()
  let rejected = 0
  for (const receiver of [text, {}, new Proxy(array, {})]) {
    try { Reflect.apply(descriptor.value, receiver, []) } catch (error) { if (error instanceof TypeError) rejected++ }
  }
  const tags = [array, text, map, set, regexp].map(iterator => Object.prototype.toString.call(iterator))
  return [array.next === proto.next, Object.getPrototypeOf(bytes) === proto,
    [text, map, set, regexp].every(iterator => Object.getPrototypeOf(Object.getPrototypeOf(iterator)) === shared),
    Object.getPrototypeOf(Object.getPrototypeOf(Object.getPrototypeOf(sync()))) === shared,
    Reflect.apply(shared[Symbol.iterator], 'receiver', []),
    Reflect.apply(asyncPrototype[Symbol.asyncIterator], 'async', []),
    borrowed.value, Object.getPrototypeOf(result) === Object.prototype, Object.keys(result).join(':'),
    descriptor.value.length, descriptor.enumerable, rejected, tags.join(':')].join('/')
}
