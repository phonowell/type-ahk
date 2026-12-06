let trace = ''

function log(text: string): string { trace += text + '/'; return text }

function key<T extends string>(value: T): T {
  log('key-' + value)
  return value
}

class Base {
  protected current = 4
  get score(): number { log('get'); return this.current }
  set score(value: number) { log('set'); this.current = value }
}

function parent(): typeof Base { log('heritage'); return Base }

const score = 'score'
class ModuleDerived extends Base {
  next(): number { return ++super[score] }
}

export function computedClassKeys(): string {
  trace = ''
  const title = 'title'
  const method = 'read'
  const alias = 'alias'
  const number = 7
  interface Class {
    title: string
    read(): string
    alias: number
  }
  class Class extends parent() {
    // @ts-expect-error TypeScript requires a simple literal key for a field
    [key(title)] = log('instance')
    static { log('block') }
    [key(method)](): string { return this.title }
    get [key(alias)](): number { return this.current }
    set [key(alias)](value: number) { this.current = value }
    static [number](): string { return 'seven' }
    update(): number { return super[key('score')] += 2 }
  }
  const first = new Class()
  const second = new Class()
  first[key(title)] = 'changed'
  first[key(alias)] = 8
  log(first[key(method)]())
  log(second.title)
  log(Class[number]())
  log('updated-' + first.update() + ':' + first[key(alias)])
  const known = 'read'
  interface Computed { read: number }
  class Computed {
    get [key(known)](): number { return 1 }
    set [key(known)](value: number) { log('accessor-' + value) }
  }
  const computed = new Computed()
  computed[known] = 3
  log(Object.getOwnPropertyDescriptor(Computed.prototype, known)!.get!.name)

  const Name = 'Name'
  const name = 'name'
  interface Pair {
    Name(): string
    name(): string
  }
  class Pair {
    [key(Name)](): string { return 'upper' }
    [key(name)](): string { return 'lower' }
  }
  const pair = new Pair()
  log('module-' + new ModuleDerived().next())
  return trace + pair[key(Name)]() + ':' + pair[key(name)]()
}
