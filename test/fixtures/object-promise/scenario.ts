export async function objectPromise(): Promise<string> {
  const secret = Symbol('secret')
  const source = { get first() { return 2 }, [secret]: 3 }
  Object.defineProperty(source, 'hidden', { value: 4 })
  let first = 0
  const target = { set first(value: number) { first = value } }
  const copy = Object.assign(target, source)
  const keys = Object.getOwnPropertyNames(source).join(',')
  const symbols = Object.getOwnPropertySymbols(source)[0] === secret
  const descriptors = Object.getOwnPropertyDescriptors(source)
  const value = Object.fromEntries([['__proto__', 7], ['a', 1], ['a', 2]])
  const groups = Object.groupBy(['blue', 'red', 'green'], word => word.length)
  const mapped = Map.groupBy(['blue', 'red', 'green'], word => word.length)

  const earlier = Promise.withResolvers<number>()
  const later = Promise.withResolvers<number>()
  const race = Promise.race([earlier.promise, later.promise])
  later.resolve(5)
  earlier.resolve(3)
  later.resolve(8)

  const any = await Promise.any([Promise.reject('error'), race])
  const empty = Promise.race([])
  let didSettle = false
  empty.then(() => { didSettle = true })
  const failure = Promise.withResolvers<number>()
  const rejected = Promise.any([failure.promise, Promise.reject('second')])
  failure.reject('first')
  let errors = ''
  try { await rejected } catch (error) {
    if (error instanceof AggregateError) errors = error.name + '/' + error.errors.join(',')
  }
  try { await Promise.any([]) } catch (error) {
    if (error instanceof AggregateError) errors += '/' + error.errors.length
  }
  const constructed = new AggregateError([1,2], 'message', { cause: 3 })
  const resolverMetadata = (resolver: Function) => {
    const length = Object.getOwnPropertyDescriptor(resolver, 'length')!
    const name = Object.getOwnPropertyDescriptor(resolver, 'name')!
    return [Object.getOwnPropertyNames(resolver).join(','), length.value, length.configurable,
      length.enumerable, name.value === '', name.configurable].join(':')
  }
  let adopted = ''
  await Promise.resolve({
    then(resolve: (value: number) => void, reject: (reason: unknown) => void) {
      adopted = resolverMetadata(resolve) + ':' + resolverMetadata(reject)
      resolve(1)
    },
  })
  let combinator = ''
  class Custom extends Promise<number> {
    static resolve(value = 0): any {
      return {
        then(resolve: (value: number) => void) {
          combinator = resolverMetadata(resolve)
          resolve(value)
        },
      }
    }
  }
  await Promise.all.call(Custom, [4])
  return [first, copy === target, copy[secret], keys, symbols, descriptors['hidden'].enumerable,
    value['__proto__'], value.a, groups[4]?.join(','), Object.getPrototypeOf(groups) === null,
    mapped.get(3)?.join(','), await race, any, didSettle, errors, constructed.message, constructed.cause,
    resolverMetadata(earlier.resolve), adopted, combinator].join('/')
}
