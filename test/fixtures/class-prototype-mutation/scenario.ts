class First {
  own = 'first'
  static label = 'first static'
  get label(): string { return 'first ' + this.own }
  describe(): string { return 'first method' }
}

class Second {
  own = 'second'
  static label = 'second static'
  get label(): string { return 'second ' + this.own }
  describe(): string { return 'second method' }
}

class Derived extends First {}

function makeRuntimeClass() {
  return class {
    #private = 'private'
    static branded(candidate: object): boolean { return #private in candidate }
    describe(): string { return this.#private }
  }
}

export function classPrototypeMutation(): string {
  const constructorUnchanged = Object.setPrototypeOf(First, Object.getPrototypeOf(First)) === First
  const rootUnchanged = Object.setPrototypeOf(First.prototype, Object.getPrototypeOf(First.prototype)) === First.prototype
  const instance = new First()
  const alias = instance
  Object.setPrototypeOf(instance, Second.prototype)
  const switched = instance instanceof Second && !(instance instanceof First) &&
    Object.getPrototypeOf(alias) === Second.prototype && Object.hasOwn(alias, 'own')
  const firstResult = `${alias.label}/${alias.describe()}/${switched}`

  const derived = new Derived()
  Object.setPrototypeOf(Derived.prototype, Second.prototype)
  Object.setPrototypeOf(Derived, Second)
  const mutated = Object.getPrototypeOf(Derived) === Second && derived instanceof Second && derived instanceof Derived
  let cycles = 0
  try { Object.setPrototypeOf(Second.prototype, Derived.prototype) } catch { cycles += 1 }
  try { Object.setPrototypeOf(Second, Derived) } catch { cycles += 1 }
  const preserved = Object.getPrototypeOf(Derived.prototype) === Second.prototype
  const Runtime = makeRuntimeClass()
  const Alternate = makeRuntimeClass()
  const runtime = new Runtime()
  Object.setPrototypeOf(runtime, Alternate.prototype)
  const branded = Runtime.branded(runtime) && !Alternate.branded(runtime) && runtime instanceof Alternate
  return `${firstResult}/${derived.label}/${Derived.label}/${mutated}/${cycles}/${preserved}/${branded}/${constructorUnchanged && rootUnchanged}`
}
