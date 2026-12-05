export async function datePromiseIntrinsics(): Promise<string> {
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
    rejectedDate, rejectedPromise, rejectedExecutor,
  ].join('|')
}
