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
class ComputedConstructor {
  ['constructor'](): number { return 18 }
}

function privateMethodClass() {
  return class {
    #method(): number { return 18 }
    read(): () => number { return this.#method }
  }
}

class FrozenDuringInitialization {
  field = Object.freeze(this)
}

class NumericMethodBase { 1(): number { return 19 } }
class NumericMethodDerived extends NumericMethodBase { read(): number { return super[1]() } }

function local(): typeof Base {
  return class extends Base {
    field = 'local'
  }
}

class Mutable {
  field = 1
  #counter = 0
  static label = 'mutable'
  get doubled(): number { return this.field * 2 }
  set doubled(value: number) { this.field = value / 2 }
  method(): number { return this.field }
  increment(): number { return ++this.#counter }
}

function classDescriptors(): string {
  const value = new Mutable()
  const second = new Mutable()
  const key = Symbol('descriptor')
  const accessor = Object.getOwnPropertyDescriptor(Mutable.prototype, 'doubled')!
  Object.defineProperties(value, {
    [key]: { value: 18, enumerable: true, configurable: true },
    added: { get: accessor.get, set: accessor.set, enumerable: true, configurable: true },
  })
  const inheritedSet = Reflect.set(Mutable.prototype, 'doubled', 12, value)
  const explicitGetter = Reflect.get(value, 'added', second)
  Reflect.set(value, 'added', 16)
  const setters = inheritedSet && explicitGetter === 2 && value.field === 8 && second.field === 1
  const method = Object.getOwnPropertyDescriptor(Mutable.prototype, 'method')!
  Object.defineProperty(Mutable.prototype, 'method', { writable: false })
  const methodLocked = !Reflect.set(Mutable.prototype, 'method', method.value, second) &&
    method.value === value.method && value.method() === 8
  Object.defineProperty(Mutable.prototype, 'method', { writable: true })
  Mutable.prototype.method = accessor.get!
  const replaced = value.method() === 16 && !Object.getOwnPropertyDescriptor(Mutable.prototype, 'method')!.enumerable
  const copied: any = { ...value }
  const enumeration = copied[key] === 18 && copied.added === 16 &&
    Reflect.deleteProperty(value, 'added') && !Object.hasOwn(value, 'added') &&
    Reflect.defineProperty(value, 'added', { value: 4, enumerable: true, configurable: true }) &&
    Object.keys(value).join(',') === 'field,added'
  Object.seal(value)
  value.field += 1
  const sealed = Object.isSealed(value) && !Object.isFrozen(value) && value.field === 9 &&
    !Reflect.deleteProperty(value, 'field') && !Reflect.defineProperty(value, 'newProperty', { value: true })
  Object.freeze(value)
  let denied = false
  try { value.field = 100 } catch (failure) { denied = failure instanceof TypeError }
  const frozen = Object.isFrozen(value) && denied && value.field === 9 &&
    value.increment() === 1 && !Reflect.setPrototypeOf(value, Base.prototype)
  Object.freeze(Mutable)
  const frozenStatic = Object.isFrozen(Mutable) && !Reflect.set(Mutable, 'label', 'new') &&
    !Reflect.deleteProperty(Mutable, 'prototype') && Mutable.label === 'mutable'
  return [setters, methodLocked, replaced, enumeration, sealed, frozen, frozenStatic].join('/')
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
  const computed = Object.getOwnPropertyDescriptor(ComputedConstructor.prototype, 'constructor')!
  const First = privateMethodClass()
  const Second = privateMethodClass()
  const methodIdentity = new First().read() === new First().read() && new First().read() !== new Second().read()
  let fieldDenied = false
  try { new FrozenDuringInitialization() } catch (error) { fieldDenied = error instanceof TypeError }
  return [identities, ownership, constructors, reflection, value.constructor === NativeBase,
    Derived.prototype.constructor === Derived, computed.value.call(new ComputedConstructor()), computed.enumerable, methodIdentity,
    value[marker](), localValue[marker](), value.identify(), new NumericMethodDerived().read(), fieldDenied, classDescriptors(), computedKeys()].join('/')
}

function computedKeys(): string {
  const events: string[] = []
  const symbol = Symbol('class key')
  const key = { [Symbol.toPrimitive](hint: string) { events.push(hint); return symbol } }
  class Computed {
    // @ts-expect-error JavaScript accepts an object as a computed class key.
    get [key]() { return 3 }
    // @ts-expect-error JavaScript converts null to a key.
    static [null]() { return 4 }
  }
  // @ts-expect-error JavaScript coerces a computed class access.
  const value = new Computed()[key]
  return [value, (Computed as any).null(), Object.hasOwn(Computed.prototype, symbol), events.join(',')].join(':')
}
