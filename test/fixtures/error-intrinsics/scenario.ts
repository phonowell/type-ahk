export function errorIntrinsics(): string {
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
  return values.join('/')
}
