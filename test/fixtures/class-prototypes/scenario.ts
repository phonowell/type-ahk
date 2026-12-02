const marker = Symbol('marker')

class Base {
  field = 'base'
  static tag = 'constructor'
  get label(): string { return this.field }
  [marker](): string { return this.label }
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
  return `${identities}/${ownership}/${value[marker]()}/${localValue[marker]()}`
}
