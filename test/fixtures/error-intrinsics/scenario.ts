class FixtureError extends Error {}

export async function errorIntrinsics(): Promise<string> {
  if (Error.prototype.constructor !== Error || TypeError.prototype.constructor !== TypeError ||
      Object.getOwnPropertyDescriptor(RangeError.prototype, 'constructor')?.value !== RangeError.prototype.constructor)
    throw new Error('error prototype constructor identity')
  const original = Error.prototype.toString
  try {
    Error.prototype.toString = Object.prototype.toString
    if (new Error().toString() !== '[object Error]') throw new Error('error prototype dispatch')
  } finally {
    Error.prototype.toString = original
  }
  const ErrorAlias = Error
  const TypeErrorAlias = TypeError
  const RangeErrorAlias = RangeError
  const called = TypeErrorAlias('called', { cause: 'reason' })
  const constructed = new RangeErrorAlias('constructed')
  const property = Object.getOwnPropertyDescriptor(TypeErrorAlias, 'name')!
  const values = [
    TypeErrorAlias === TypeError, typeof TypeErrorAlias, TypeErrorAlias.name, TypeErrorAlias.length,
    property.value, property.writable, property.enumerable, property.configurable, AggregateError.length,
    called.message, called.cause, called.constructor === TypeErrorAlias,
    constructed.message, constructed.constructor === RangeErrorAlias,
    constructed instanceof RangeErrorAlias, constructed instanceof ErrorAlias,
    Object.getPrototypeOf(called) === TypeErrorAlias.prototype,
    Object.getPrototypeOf(TypeErrorAlias) === ErrorAlias,
    Object.getPrototypeOf(TypeErrorAlias.prototype) === ErrorAlias.prototype,
  ]
  try {
    Object.getPrototypeOf(null as any)
  } catch (failure: any) {
    values.push(failure.constructor === TypeErrorAlias, failure instanceof ErrorAlias, failure.name)
  }
  const subclass = new FixtureError('subclass message')
  if (Object.prototype.propertyIsEnumerable.call(subclass, 'message')) throw new Error('enumerable message')
  try {
    await Promise.resolve().then(() => { throw subclass })
  } catch (failure: any) {
    values.push(failure === subclass, failure.constructor === FixtureError, failure instanceof ErrorAlias,
      Object.getPrototypeOf(failure) === FixtureError.prototype,
      Object.getPrototypeOf(FixtureError.prototype) === ErrorAlias.prototype, failure.message)
  }
  return values.join('/')
}
