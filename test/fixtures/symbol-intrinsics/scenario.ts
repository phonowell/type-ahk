export function symbolIntrinsics(): string {
  const description = { toString() { return {} }, valueOf() { return 'converted' } }
  if (Symbol(description as any).description !== 'converted') throw new Error('description coercion')
  const create = Symbol
  const registered = create.for('sample')
  const fresh = create('sample')
  const boxed = Object(fresh)
  const getDescription = Object.getOwnPropertyDescriptor(Symbol.prototype, 'description')!.get!
  const iterator = Object.getOwnPropertyDescriptor(create, 'iterator')!
  let rejected = false
  try {
    Reflect.construct(create, [])
  } catch (error) {
    rejected = error instanceof TypeError
  }
  return [create === Symbol, create.name, create.length, create.iterator === Symbol.iterator,
    iterator.value === Symbol.iterator, iterator.writable, iterator.enumerable, iterator.configurable,
    registered === Symbol.for('sample'), registered !== fresh, create.keyFor(registered),
    create.keyFor(fresh) === undefined, fresh.toString(), fresh.valueOf() === fresh,
    boxed.valueOf() === fresh, getDescription.call(boxed), rejected].join('|')
}
