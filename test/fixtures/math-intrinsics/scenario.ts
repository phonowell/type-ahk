export function mathIntrinsics(): string {
  const original = Math.abs
  const alias = Math
  const initial = Object.getOwnPropertyDescriptor(Math, 'abs')!
  const constant = Object.getOwnPropertyDescriptor(Math, 'PI')!
  const ownName = Object.getOwnPropertyDescriptor(original, 'name')!
  function replace(): number {
    alias.abs = value => value + 10
    return -4
  }
  try {
    const first = Math.abs(replace())
    const dynamic = alias.abs(3)
    const prior = original(-5)
    const checked = [
      alias === Math, initial.value === original, initial.enumerable, initial.writable, initial.configurable,
      constant.value === Math.PI, constant.writable, constant.configurable, Math[Symbol.toStringTag],
      original.name, original.length, ownName.configurable, ownName.writable, Object.getPrototypeOf(original) === Function.prototype,
      first, dynamic, prior, Math.pow.length, Math.random.length, Math.max === alias.max,
    ]
    return checked.join('/')
  } finally {
    alias.abs = original
  }
}
