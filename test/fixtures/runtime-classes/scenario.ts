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
  return trace
}
