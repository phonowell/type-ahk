let trace = ''

function log(text: string): string { trace += text + '/'; return text }

class Base {
  before = this.initialState()
  #value = 'base'
  static early = Base.observed(Base)
  static #state = 'base-class'
  #method(): string { return this.#value }
  get #accessor(): string { return this.#method() }
  set #accessor(text: string) { this.#value = text }

  initialState(): string {
    return (#method in this && #accessor in this && !(#value in this)) ? 'ordered' : 'wrong order'
  }
  read(): string { return this.#accessor }
  write(text: string): void { this.#accessor = text }
  static observed(value: typeof Base): string { return #state in value ? value.#state : 'absent' }
}

class Child extends Base {
  #value = 'child'
  childValue(): string { return this.#value }
}

function make(label: string) {
  return class Local {
    #slot = label
    static has(value: object): boolean { return #slot in value }
    read(other: Local): string { return other.#slot }
    write(other: Local): string { return other.#slot = log('rhs') }
    add(other: Local): string { return other.#slot += log('compound rhs') }
  }
}

function opaque<T>(value: T): unknown { return value }

export function privateMembers(): string {
  trace = ''
  const child = new Child()
  child.write('updated')
  log(child.before + ':' + child.read() + ':' + child.childValue())
  log(Base.early + ':' + Base.observed(Base) + ':' + Base.observed(Child))
  const First = make('one')
  const Second = make('two')
  const first = new First()
  const second = new Second()
  log(First.has(first) && Second.has(second) && !First.has(second) && !First.has({}) ? 'separate' : 'shared')
  log(first.read(first))
  try {
    first.read(second)
  } catch {
    log('read rejected')
  }
  try {
    first.write(second)
  } catch {
    log('write rejected')
  }
  try {
    first.add(second)
  } catch {
    log('compound rejected')
  }
  try {
    First.has(opaque(1) as object)
  } catch {
    log('primitive rejected')
  }
  log(privateErrors())
  return trace
}

function privateErrors(): string {
  const trace: string[] = []
  class Brand {
    #method(): string { return 'method' }
    get #accessor(): string { return 'accessor' }
    writeMethod(): void {
      // @ts-expect-error TypeScript reports the private method as read-only.
      this.#method = 'value'
    }
    writeAccessor(): void {
      // @ts-expect-error TypeScript reports the getter-only accessor as read-only.
      this.#accessor = 'value'
    }
    addMethod(): void {
      // @ts-expect-error TypeScript reports the private method as read-only.
      this.#method += 1
    }
    subtractAccessor(): void {
      // @ts-expect-error TypeScript reports the getter-only accessor as read-only.
      this.#accessor -= 1
    }
  }
  const brand = new Brand()
  for (const write of [brand.writeMethod, brand.writeAccessor, brand.addMethod, brand.subtractAccessor]) {
    try {
      write.call(brand)
    } catch (error) {
      trace.push(error instanceof TypeError ? 'type' : 'other')
    }
  }
  class ReusedBase {
    constructor(value?: any) { return value }
  }
  class Reused extends ReusedBase {
    #slot = 1
  }
  const reused = new Reused()
  try {
    new (Reused as any)(reused)
  } catch (error) {
    trace.push(error instanceof TypeError ? 'duplicate' : 'other')
  }
  class Stable {
    #method(): string { return 'method' }
    read(): unknown { return this.#method }
    shortCircuit(): unknown {
      // @ts-expect-error TypeScript reports the private method as read-only.
      return this.#method ||= () => { throw new Error('unused') }
    }
  }
  const stable = new Stable()
  trace.push(stable.shortCircuit() === stable.read() ? 'stable' : 'unstable')
  return trace.join(',')
}
