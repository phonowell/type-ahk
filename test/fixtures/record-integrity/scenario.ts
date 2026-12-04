export function recordIntegrity(): string {
  const prototype = {
    get seen() {
      const receiver = this as unknown as { value?: number } | undefined
      return receiver?.value
    },
    set seen(value: number | undefined) { (this as { value?: number }).value = value },
  }
  const target = Object.create(prototype) as { value: number; readonly label?: string }
  target.value = 2
  const receiver = { value: 10 }
  const set = Reflect.set(target, 'seen', 11, receiver)
  const get = Reflect.get(target, 'seen', receiver)
  const absentReceiver = Reflect.get(target, 'seen', undefined)
  const receiverWrite = Reflect.set(target, 'value', 12, receiver)
  const locked = Reflect.defineProperty(target, 'label', { value: 'locked' })
  const lockedRedefinition = Reflect.defineProperty(target, 'label', { value: 'other' })
  const prevent = Reflect.preventExtensions(target)
  const adding = Reflect.set(target, 'missing', 5)
  const writing = Reflect.set(target, 'value', 3)
  const samePrototype = Reflect.setPrototypeOf(target, prototype)
  const newPrototype = Reflect.setPrototypeOf(target, {})
  const frozen = Object.freeze(target) === target
  const frozenWrite = Reflect.set(target, 'value', 4)
  const deleted = Reflect.deleteProperty(target, 'value')
  const callback = function (this: { value: number }, increment: number) { return this.value + increment }
  const arrayLike = { 0: 6, length: 1 }
  const directApply = Reflect.apply(callback, receiver, arrayLike)
  return [get, absentReceiver, set, receiver.value, receiverWrite, locked, lockedRedefinition, prevent, adding,
    writing, samePrototype, newPrototype, frozen, frozenWrite, deleted, Object.isFrozen(target),
    Object.isSealed(target), Reflect.isExtensible(target), Reflect.ownKeys(target).join(','),
    Reflect.getOwnPropertyDescriptor(target, 'value')?.writable, Reflect.has(target, 'seen'), directApply,
    Object.isExtensible(5), Object.isFrozen(5)].join('/')
}
