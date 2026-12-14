export function construction(): string {
  const marker = { inherited: 8 }
  function readTarget() { return new.target }
  function Source(this: { value: number, ownTarget: boolean, nestedTarget: boolean }, value = 3) {
    this.value = value
    this.ownTarget = new.target === Target
    this.nestedTarget = readTarget() === undefined && (() => new.target)() === Target
    return 15
  }
  function Target() {}
  Target.prototype = marker
  const built = Reflect.construct(Source, { length: 1, 0: 7 }, Target)
  const direct = new (Source as any)()
  const Bound = Source.bind(null as any, 9)
  const bound = Reflect.construct(Bound, [], Target)
  const replaced = Reflect.construct(function () { return { explicit: true } }, [])
  const descriptor = Object.getOwnPropertyDescriptor(Source, 'prototype')!

  class First {
    value: number
    constructor(value: number) { this.value = value }
  }
  class Second {}
  const native = Reflect.construct(First, [5], Second)

  let reads = 0
  let failures = 0
  const list = { get length() { reads++; return 0 } }
  for (const invalid of [() => 0, async function () {}, function* () {}]) {
    try { Reflect.construct(Source, list, invalid) } catch (error) {
      if (error instanceof TypeError) failures++
    }
  }
  try { Reflect.construct(Source, list, undefined as any) } catch (error) {
    if (error instanceof TypeError) failures++
  }

  return [built.value, built.inherited, built.ownTarget, built.nestedTarget, built instanceof Target,
    direct.value, direct instanceof Source, bound.value, bound instanceof Target, replaced.explicit,
    descriptor.writable, descriptor.enumerable, descriptor.configurable, Source.prototype.constructor === Source,
    Reflect.construct === Reflect['construct'], Reflect.construct.length, native.value, native instanceof Second,
    reads, failures, readTarget() === undefined, derivedConstruction(), nativeAllocation()].join('|')
}

function nativeAllocation(): string {
  class Alternate { label() { return 'alternate' } }
  const bytes = Reflect.construct(Uint8Array, [2], Alternate) as any
  bytes[0] = 257
  const length = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Uint8Array.prototype), 'length')!.get!
  return [Object.getPrototypeOf(bytes) === Alternate.prototype, bytes instanceof Alternate, bytes instanceof Uint8Array,
    bytes.label(), bytes[0], length.call(bytes), bytes[-1] === undefined].join(':')
}

function derivedConstruction(): string {
  const events: string[] = []
  function Base(this: any, replace: boolean) {
    this.value = events.push((new.target as unknown) === Derived ? 'target' : 'other')
    if (replace) return { value: 12 }
  }
  Base.prototype.inherited = 5
  class Derived extends (Base as any) {
    field = 6
    constructor(replace: boolean) {
      try {
        // @ts-expect-error Exercise the JavaScript runtime check.
        void this.field
      } catch (error) { events.push(error instanceof ReferenceError ? 'unbound' : 'other') }
      super(replace)
    }
  }
  const initialized = new Derived(false)
  const replaced = new Derived(true)
  class Parent {}
  class ReturnsObject extends Parent {
    // @ts-expect-error JavaScript permits returning an object without super().
    constructor() { return { explicit: true } }
  }
  class FinallyBinds extends Parent {
    constructor() { try { return } finally { super() } }
  }
  class MissingSuper extends Parent {
    constructor() { if (false) super() }
  }
  class ReturnsPrimitive extends Parent {
    // @ts-expect-error Exercise the JavaScript runtime check.
    constructor() { return 7 as any }
  }
  let missing = false
  let primitive = false
  try { new MissingSuper() } catch (error) { missing = error instanceof ReferenceError }
  try { new ReturnsPrimitive() } catch (error) { primitive = error instanceof TypeError }
  return [initialized.inherited, initialized.field, initialized instanceof Base, replaced.value, replaced.field, Object.hasOwn(replaced, 'field'),
    replaced instanceof Derived, Object.getPrototypeOf(Derived) === Base, Object.getPrototypeOf(Derived.prototype) === Base.prototype,
    Object.hasOwn(new ReturnsObject(), 'explicit'), new FinallyBinds() instanceof Parent, missing, primitive, events.join(',')].join(':')
}
