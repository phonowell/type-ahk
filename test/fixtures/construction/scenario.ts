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
    reads, failures, readTarget() === undefined].join('|')
}
