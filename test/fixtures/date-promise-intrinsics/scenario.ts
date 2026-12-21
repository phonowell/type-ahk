export async function datePromiseIntrinsics(): Promise<string> {
  const target = Object.defineProperty(function () {}.bind(null), 'prototype', {
    get() { throw new Error('premature promise prototype read') },
  })
  try {
    Reflect.construct(Promise, [null], target)
    throw new Error('missing executor validation')
  } catch (error) {
    if (!(error instanceof TypeError)) throw error
  }
  Promise.prototype.finally.call({
    then(ok: Function, bad: Function) {
      if (ok.length !== 1 || bad.length !== 1 || ok.name !== '' || bad.name !== '') throw new Error('finally handlers')
    },
  } as any, () => {})
  const stamp = new Date(1234567000)
  if (Date.parse(stamp.toString()) !== +stamp || Date.parse(stamp.toUTCString()) !== +stamp)
    throw new Error('calendar date round trip')
  try {
    Reflect.construct(DataView, [new ArrayBuffer(0), 1], target)
    throw new Error('missing view validation')
  } catch (error) {
    if (!(error instanceof RangeError)) throw error
  }
  const DateConstructor = Date
  const PromiseConstructor = Promise
  const date = Reflect.construct(DateConstructor, [0])
  const promise = new PromiseConstructor<number>(resolve => resolve(23))
  const future = PromiseConstructor.resolve(41)
  const getTime = DateConstructor.prototype.getTime
  const then = PromiseConstructor.prototype.then
  const dateParse = DateConstructor.parse
  const resolve = PromiseConstructor.resolve
  const toJSON = Date.prototype.toJSON
  const requested = { valueOf: () => 7, toISOString: () => 'custom ISO' }
  const thenable = { then: (ok: unknown, bad: unknown) => bad }
  const rejected = (reason: unknown) => reason
  const description = Object.getOwnPropertyDescriptor(DateConstructor.prototype, 'getTime')!
  let rejectedDate = false
  let rejectedPromise = false
  let rejectedExecutor = false
  try {
    getTime.call({})
  } catch (error) {
    rejectedDate = error instanceof TypeError
  }
  try {
    resolve(4)
  } catch (error) {
    rejectedPromise = error instanceof TypeError
  }
  try {
    new (PromiseConstructor as any)()
  } catch (error) {
    rejectedExecutor = error instanceof TypeError
  }
  const passThrough = await future.then(3 as any)
  const borrowed = await then.call(promise, (value: unknown) => value)
  return [
    DateConstructor === Date, PromiseConstructor === Promise, DateConstructor.length, PromiseConstructor.length,
    Object.getPrototypeOf(date) === DateConstructor.prototype, date.constructor === DateConstructor,
    Object.getPrototypeOf(promise) === PromiseConstructor.prototype, Object.getPrototypeOf(future) === Promise.prototype,
    date instanceof DateConstructor, promise instanceof PromiseConstructor, PromiseConstructor[Symbol.species] === Promise,
    date.getTime === description.value, description.enumerable, getTime.call(date), dateParse('1970-01-01T00:00:00Z'),
    (DateConstructor.prototype as any).toGMTString === Date.prototype.toUTCString, typeof DateConstructor(), toJSON.call(requested),
    Object.is(Promise.prototype.catch.call(thenable, rejected), rejected), then === future.then, borrowed, passThrough,
    rejectedDate, rejectedPromise, rejectedExecutor, await promiseCapabilities(),
  ].join('|')
}

export function dateSetterOrder(): string {
  const setters = ['setDate', 'setMonth', 'setHours', 'setMinutes', 'setSeconds', 'setMilliseconds',
    'setUTCDate', 'setUTCMonth', 'setUTCHours', 'setUTCMinutes', 'setUTCSeconds', 'setUTCMilliseconds'] as const
  const results: string[] = []
  for (const name of setters) {
    const date = new Date(NaN)
    let converted = 0
    const value = { valueOf() { converted++; date.setTime(0); return 1 } }
    let result = NaN
    try { result = (date as any)[name](value) } catch (error) { results.push(name + ':throw:' + (error as Error).name); continue }
    results.push([Number.isNaN(result), converted, date.getTime()].join(':'))
  }
  return results.join('/')
}

async function promiseCapabilities(): Promise<string> {
  const Base = Promise
  class Derived<T> extends Base<T> {}
  class DefaultSpecies<T> extends Promise<T> {
    static get [Symbol.species](): PromiseConstructor { return Promise }
  }
  const value = new Derived<number>(resolve => resolve(4))
  const chained = value.then(item => item + 1)
  const same = Derived.resolve(value) === value
  const wrapped = Promise.resolve(value)
  const fallback = DefaultSpecies.resolve(7).then(item => item + 1)
  const retained = chained instanceof Derived && Object.getPrototypeOf(value) === Derived.prototype &&
    Object.getPrototypeOf(Derived) === Promise && value.constructor === Derived
  const pair = Derived.withResolvers<number>()
  pair.resolve(12)
  const constructed = Reflect.construct(Promise, [(resolve: (value: number) => void) => resolve(13)], Derived)
  const options = await Derived.all([value, chained, pair.promise])

  const trace: string[] = []
  class Synchronous<T> extends Promise<T> {
    static resolve: any
  }
  Object.defineProperty(Synchronous, 'resolve', {
    get() {
      trace.push('resolve')
      return function (item: number) {
        if (item === 3) throw new Error('abrupt')
        return { then(accept: (value: number) => void) { accept(item); accept(99) } }
      }
    },
  })
  function* numbers() {
    try { yield 1; yield 2; yield 3 }
    finally { trace.push('close') }
  }
  let closed = false
  try { await Synchronous.all(numbers()) } catch (error: any) { closed = error.message === 'abrupt' }
  const repeated = await Synchronous.all([1, 2])

  const overridden = Promise.resolve(3)
  Object.defineProperty(overridden, 'then', { get() {
    trace.push('get then')
    return function (accept: (value: number) => void) { trace.push('call then'); accept(9) }
  } })
  const adopted = new Promise<number>(resolve => resolve(overridden))
  trace.push('queued')
  const answer = await adopted
  const forwarded = Promise.prototype.finally.call({ then(first: any, second: any) { return first === second } }, 7 as any)
  return [retained, same, wrapped !== value, await wrapped, fallback instanceof DefaultSpecies, await fallback,
    options.join(','), constructed instanceof Derived, await constructed,
    closed, repeated.join(','), forwarded, answer, trace.join(',')].join('/')
}
