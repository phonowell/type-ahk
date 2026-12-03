let trace = ''

function log(text: string): string { trace += text + '/'; return text }

class Base {
  value: string
  constructor(value: string) { this.value = log('base-' + value) }
  read(): string { return this.value }
  get label(): string { return 'get-' + this.value }
  static read(): string { return 'static-base' }
}

function moduleBase(): typeof Base { return Base }
class ModuleDerived extends moduleBase() {
  read(): string { return 'module-' + super.read() }
}
class ModuleLeaf extends ModuleDerived {}

function withLabel<T extends new (...args: any[]) => Base>(Parent: T) {
  return class Labeled extends Parent {
    suffix = '!'
    constructor(...args: any[]) { super(...args) }
    read(): string { return this.value + this.suffix }
  }
}

function make(label: string) {
  let count = 0
  function getBase(): typeof Base {
    log('heritage-' + label)
    return Base
  }
  return class Local extends getBase() {
    static visit = log('static-' + label)
    static { log(this.visit + '-block') }
    extra = log('field-' + label)
    constructor(text: string) {
      super(text)
      count += 1
      log('constructor-' + count)
    }
    read(): string { return super.read() + ':' + super.label + ':' + this.extra + ':' + count }
    get current(): string { return label }
    set current(value: string) { label = value }
    static read(): string { return super.read() + ':' + Local.visit }
  }
}

export function runtimeClasses(): string {
  trace = ''
  const First = make('a')
  const Second = make('b')
  const first = new First('one')
  const second = new Second('two')
  first.current = 'updated'
  log(first.current + ':' + second.current)
  log(first.read())
  log(second.read())
  log(First.read())
  log(first instanceof First && first instanceof Base && !(first instanceof Second) ? 'identity' : 'shared')
  const classes = [1, 2].map((value: number) => class {
    read(): number { return value }
  })
  const LoopClass = classes[0]!
  log('loop-' + new LoopClass().read())
  class Declaration {
    read(): string { return first.current }
  }
  log(new Declaration().read())
  log(new ModuleLeaf('leaf').read())
  const Labeled = withLabel(Base)
  class Final extends Labeled {}
  const labeled = new Final('mixin')
  log(labeled.read() + ':' + labeled.label)
  log(labeled instanceof Labeled && labeled instanceof Base ? 'mixin-identity' : 'mixin-wrong')
  log(construction())
  log(ambientAndPrivate())
  return trace
}

declare class ExternalBase { value: string }

function ambientAndPrivate(): string {
  let missing = false
  try {
    class Derived extends ExternalBase {}
    new Derived()
  } catch (error) {
    missing = error instanceof ReferenceError
  }
  class Owner {
    static #label() { return 'private' }
    static label(Owner: any): string {
      return Owner.#label()
    }
  }
  const label = Owner.label(Owner)
  let wrong = false
  try { Owner.label({}) } catch (error) { wrong = error instanceof TypeError }
  return `${missing}|${label}|${wrong}`
}

function construction(): string {
  let events = ''
  class Root {
    reader: () => boolean
    constructor(value: string) {
      events += value
      this.reader = () => new.target === Leaf
    }
  }
  class Leaf extends Root {
    own = 'own'
    same: boolean
    constructor() {
      const receiver = super('first/') as unknown as Root
      this.same = receiver === this
      try {
        const methods = { [(super('again/'), 'repeat')]() {} }
        methods.repeat()
      } catch (error) {
        events += error instanceof ReferenceError ? 'reference/' : 'unexpected/'
      }
    }
  }
  const leaf = new Leaf()
  const root = new Root('root/')
  function called() { return new.target }
  class FromObject extends Object { value = 7 }
  class Detached extends (null) {}
  let nullConstructor = false
  try { new Detached() } catch (error) { nullConstructor = error instanceof TypeError }
  const plain = { name: 'plain' }
  const inherited = new FromObject()
  return `${events}|${leaf.reader()}|${root.reader()}|${leaf.same}|${leaf.own}|${called() === undefined}|${inherited.value}|` +
    `${Object.getPrototypeOf(Detached.prototype) === null}|${nullConstructor}|${new Object(plain) === plain}|` +
    `${Object.getPrototypeOf(new Object()) === Object.prototype}|${Object.getPrototypeOf(Object(3)) === Number.prototype}`
}
