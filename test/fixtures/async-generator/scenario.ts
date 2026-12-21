export async function asyncGenerators(): Promise<string> {
  const source = {
    [Symbol.asyncIterator]() { return this },
    next() { return Promise.resolve({ done: false as const, value: 1 }) },
  }
  async function* forward(): AsyncGenerator<number, number, unknown> { return yield* source as any }
  const forwarding = forward()
  await forwarding.next()
  const end = await forwarding.return(Promise.resolve(3))
  if (!end.done || end.value !== 3) throw new Error('missing delegated return')
  let trace = ''

  async function* steps(tag: string): AsyncGenerator<string, string, string | undefined> {
    trace += tag
    try {
      const sent = yield await Promise.resolve('first')
      yield Promise.resolve(sent ?? 'missing')
      return Promise.resolve('done')
    } catch (error) {
      yield 'caught:' + (error as string)
    } finally {
      await Promise.resolve()
      trace += 'clean' + tag
    }
    return 'recovered'
  }

  async function* delegate(): AsyncGenerator<string, string, string | undefined> {
    yield* ['x', 'y']
    return 'outer:' + (yield* steps('d'))
  }

  function* synchronous(): Generator<string, string, undefined> {
    yield 'sync'
    return 'sync-done'
  }

  async function* mixed(): AsyncGenerator<string, string, undefined> {
    return yield* synchronous()
  }

  async function* failing(tag: string): AsyncGenerator<string, string, undefined> {
    try {
      yield 'open'
    } finally {
      await Promise.resolve()
      trace += tag
      throw 'close-error'
    }
    return 'closed'
  }

  async function consume(throws: boolean): Promise<string> {
    try {
      for await (const item of failing(throws ? 'T' : 'B')) {
        trace += item
        if (throws) throw 'body-error'
        break
      }
    } catch (error) {
      return error as string
    }
    return 'wrong'
  }

  async function* rejected(): AsyncGenerator<string, string, undefined> {
    try {
      yield Promise.reject('yield-error')
    } catch (error) {
      yield error as string
    }
    try {
      return Promise.reject('return-error')
    } catch (error) {
      return error as string
    }
  }

  const iterator = steps('a')
  const first = iterator.next()
  const second = iterator.next('sent')
  const third = iterator.next()
  trace += 'queue'
  const a = await first
  const b = await second
  const c = await third

  const delegated = delegate()
  const d = await delegated.next()
  const e = await delegated.next()
  const f = await delegated.next()
  const g = await delegated.throw('injected')
  const h = await delegated.next()
  const stopped = steps('r')
  await stopped.next()
  const closing = await stopped.return(Promise.resolve('closed'))
  const unopened = await steps('unused').return('early')
  const errors = rejected()
  const yieldError = await errors.next()
  const returnError = await errors.next()
  const sync = mixed()
  const syncFirst = await sync.next()
  const syncLast = await sync.next()

  const iterable = {
    [Symbol.iterator]() {
      return {
        next() {
          if (arguments.length) throw new Error('unexpected next argument')
          return { value: 1, done: false }
        },
        return() {
          if (arguments.length) throw new Error('unexpected return argument')
          return { value: 0, done: true }
        },
      }
    },
  }
  for await (const value of iterable) { if (value === 1) break }
  let values = ''
  for await (const value of [Promise.resolve('one'), Promise.resolve('two')]) values += value
  for await (const point of 'a😀') values += point
  for await (const value of synchronous()) values += value
  const closeError = await consume(false)
  const bodyError = await consume(true)
  const dynamic = await dynamicDelegation()
  return a.value + '/' + b.value + '/' + c.value + '/' + d.value + e.value + f.value + '/' + g.value + '/' + h.value
    + '/' + closing.value + '/' + unopened.value + '/' + yieldError.value + '/' + returnError.value
    + '/' + syncFirst.value + '/' + syncLast.value + '/' + values + '/' + closeError + '/' + bodyError + '/' + trace + '/' + dynamic
}

async function dynamicDelegation(): Promise<string> {
  const failure = {}
  function abrupt(): never { throw failure }
  async function* withError() { yield* (abrupt() as any) }
  function* withValue(source: any) { yield* source }
  async function* withAsyncValue(source: any) { yield* source }
  const broken = withError()
  let original = false
  try { await broken.next() } catch (error) { original = error === failure }
  let badSource = false
  try { await withAsyncValue({}).next() } catch (error) { badSource = error instanceof TypeError }
  let fallbackRead = false
  const noncallable = {
    [Symbol.asyncIterator]: false,
    get [Symbol.iterator]() { fallbackRead = true; return undefined },
  }
  let hookType = false
  try { await withAsyncValue(noncallable).next() } catch (error) { hookType = (error as any).constructor === TypeError }
  async function* recover(source: any) {
    try { yield* source } catch (error) { yield error === failure }
  }
  const propertyFailure = {
    [Symbol.asyncIterator]() {
      return { next() { return { done: false, get value() { throw failure } } } }
    },
  }
  const recovered = (await recover(propertyFailure).next()).value
  const sync: any = withValue([35])
  const asynchronous: any = withAsyncValue(['visible'])
  const next = asynchronous.next
  let brand = false
  try { await next.call(sync) } catch (error) { brand = error instanceof TypeError }
  return [withValue([1]).next().value, (await withAsyncValue(['ok']).next()).value,
    original, (await broken.next()).done, badSource, hookType, fallbackRead, recovered, 'next' in asynchronous,
    sync[Symbol.iterator]() === sync, asynchronous[Symbol.asyncIterator]() === asynchronous,
    sync.next().value, (await next.call(asynchronous)).value, (await asynchronous.return('done')).value,
    next.name, next.length, brand, Object.prototype.toString.call(asynchronous)].join(',')
}
