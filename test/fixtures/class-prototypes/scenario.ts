const marker = Symbol('marker')

class Base {
  field = 'base'
  static tag = 'constructor'
  get label(): string { return this.field }
  [marker](): string { return this.label }
  identify(): string { return this.field }
}

class Derived extends Base {
  detail = 'derived'
}

class NativeBase { static flag = true }
class NativeChild extends NativeBase { field = 1 }

function local(): typeof Base {
  return class extends Base {
    field = 'local'
  }
}

export function classPrototypes(): string {
  const value = new Derived()
  const localClass = local()
  const otherClass = local()
  const localValue = new localClass()
  const identities = Object.getPrototypeOf(value) === Derived.prototype &&
    Object.getPrototypeOf(Derived.prototype) === Base.prototype && Object.getPrototypeOf(Derived) === Base &&
    Object.getPrototypeOf(localValue) === localClass.prototype && localClass.prototype !== otherClass.prototype &&
    Object.getPrototypeOf(localClass.prototype) === Base.prototype && Object.getPrototypeOf(Base.prototype) === Object.prototype &&
    Object.getPrototypeOf(new NativeChild()) === NativeChild.prototype &&
    Object.getPrototypeOf(NativeChild.prototype) === NativeBase.prototype && Object.getPrototypeOf(NativeChild) === NativeBase &&
    Object.getPrototypeOf(NativeBase.prototype) === Object.prototype
  const ownership = Object.hasOwn(value, 'field') && Object.hasOwn(value, 'detail') &&
    !Object.hasOwn(value, 'label') && Object.hasOwn(Base.prototype, 'label') &&
    Object.hasOwn(Base.prototype, marker) && !Object.hasOwn(Derived.prototype, marker) &&
    Object.hasOwn(Base, 'tag') && !Object.hasOwn(Derived, 'tag') && Object.hasOwn(Derived, 'prototype') &&
    Object.hasOwn(NativeBase, 'flag') && !Object.hasOwn(NativeChild, 'flag')
  const constructor = Object.getOwnPropertyDescriptor(Derived.prototype, 'constructor')!
  const constructors = constructor.value === Derived && constructor.writable && !constructor.enumerable &&
    constructor.configurable && value.constructor === Derived && (localValue as any).constructor === localClass &&
    (new NativeChild()).constructor === NativeChild && !Object.hasOwn(value, 'constructor')
  const read = value.identify
  const method = Object.getOwnPropertyDescriptor(Base.prototype, 'identify')!
  const getter = Object.getOwnPropertyDescriptor(Base.prototype, 'label')!
  const own = Reflect.ownKeys(Base.prototype)
  const reflection = method.value === read && method.writable && !method.enumerable && method.configurable &&
    getter.get === Object.getOwnPropertyDescriptor(Base.prototype, 'label')!.get &&
    Reflect.get(Derived.prototype, 'label', localValue) === 'local' && own.includes(marker) &&
    own.includes('constructor') && own.includes('label') && own.includes('identify') &&
    Object.keys(Base.prototype).length === 0 && Object.keys({ ...Base.prototype }).length === 0
  ;(value as any).constructor = NativeBase
  return [identities, ownership, constructors, reflection, value.constructor === NativeBase,
    Derived.prototype.constructor === Derived, value[marker](), localValue[marker](), value.identify()].join('/')
}
