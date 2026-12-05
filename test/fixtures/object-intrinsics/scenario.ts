export function objectIntrinsics(): string {
  const constructor = Object
  const hasOwn = Object.hasOwn
  const descriptor = Object.getOwnPropertyDescriptor(constructor, 'hasOwn')!
  const existing = { value: 4 }
  const derived = constructor['create'](null, { value: { value: 7 } })
  const assign = Object.assign
  const assigned = assign({}, { a: 1 }, { b: 2 })
  let error = false
  try {
    ;(Object.getPrototypeOf as (...args: unknown[]) => unknown)()
  } catch (failure: any) {
    error = failure.constructor === TypeError
  }
  const deletable: any = Object.create({ inherited: 1 }, {
    removable: { value: 1, configurable: true }, permanent: { value: 2 },
  })
  const deleted = delete deletable.removable && delete deletable.absent && delete deletable.inherited
  let locked = false
  try {
    delete deletable.permanent
  } catch (failure: any) {
    locked = failure.constructor === TypeError
  }

  function replace(): string {
    constructor.hasOwn = () => false
    return 'value'
  }

  try {
    return [
      constructor === Object, Object.prototype.constructor === constructor,
      constructor(existing) === existing, new constructor(existing) === existing,
      Object.getPrototypeOf(existing) === Object.prototype,
      Object.getPrototypeOf(derived) === null, derived.value, assigned.a, assigned.b,
      descriptor.value === hasOwn, descriptor.writable, descriptor.enumerable, descriptor.configurable,
      Object.assign.name, Object.assign.length, Object.create.length, Object.defineProperty.length,
      (Object.is as (...args: unknown[]) => boolean)(), error,
      Object.hasOwn(existing, replace()), constructor['hasOwn'](existing, 'value'),
      hasOwn(existing, 'value'), deleted, locked, deletable.removable, deletable.inherited, deletable.permanent,
    ].join('/')
  } finally {
    constructor.hasOwn = hasOwn
  }
}
