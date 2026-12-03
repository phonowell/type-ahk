let trace = ''
function record(message: string): void { trace += message + '/' }

const symbolKey = Symbol('method')
const storedKey = Symbol('metadata entry')
let registerLater: () => void = () => {}

function mark(label: string) {
  return (value: typeof Base, context: ClassDecoratorContext<typeof Base>): void => {
    if (label === 'base') context.metadata[storedKey] = 'original'
    record('metadata ' + label + ' ' + (context.metadata[storedKey] === 'original'))
    context.metadata['layer'] = label
    registerLater = () => { context.addInitializer(() => {}) }
  }
}

function verifySymbol(value: (this: Widget) => string, context: ClassMethodDecoratorContext<Widget, (this: Widget) => string>): void {
  record('symbol ' + (context.name === symbolKey) + ' ' + (typeof context.name === 'symbol'))
  context.metadata['method'] = true
}

function scaleGetter(value: (this: Widget) => number, context: ClassGetterDecoratorContext<Widget, number>) {
  record('getter ' + (context.name === 'scaled'))
  return function (this: Widget): number { return value.call(this) * 2 }
}

function adjustSetter(value: (this: Widget, input: number) => void, context: ClassSetterDecoratorContext<Widget, number>) {
  record('setter ' + (context.name === 'scaled'))
  return function (this: Widget, input: number): void { value.call(this, input + 1) }
}

@mark('base')
class Base {
  label: string = 'base'
}

let replacement: typeof Base | undefined

function decorateClass(label: string) {
  record('evaluate ' + label)
  return (value: typeof Base, context: ClassDecoratorContext<typeof Base>): typeof Base => {
    record('apply ' + label + ' ' + context.kind + ' ' + context.name)
    context.addInitializer(function (this: typeof Base): void {
      record('init ' + label + ' ' + (this === replacement))
    })
    const decorated = class extends value {
      constructor() {
        super()
        this.label += ':' + label
      }
    }
    replacement = decorated
    return decorated
  }
}

function decorateMethod(value: (this: Base, input: string) => string,
  context: ClassMethodDecoratorContext<Base, (this: Base, input: string) => string>,
): (this: Base, input: string) => string {
  if (typeof context.name === 'string') record('method ' + context.name + ' ' + context.static)
  context.addInitializer(function (this: Base): void {
    record('method init ' + (context.access.has(this)))
  })
  return function (this: Base, input: string): string { return value.call(this, input) + ':decorated' }
}

function decorateField(value: undefined, context: ClassFieldDecoratorContext<Base, string>): (initial: string) => string {
  if (typeof context.name === 'string') record('field ' + context.name + ' ' + context.private)
  context.addInitializer(function (this: Base): void { record('field init ' + context.access.get(this)) })
  return (initial) => initial + ':initialized'
}

function decorateAccessor(
  value: ClassAccessorDecoratorTarget<Base, number>, context: ClassAccessorDecoratorContext<Base, number>,
): ClassAccessorDecoratorResult<Base, number> {
  if (typeof context.name === 'string') record('accessor ' + context.name)
  return {
    get: function (this: Base): number { return value.get.call(this) + 1 },
    set: function (this: Base, input: number): void { value.set.call(this, input * 2) },
    init: (initial: number): number => initial + 3,
  }
}

function propertyKey(): 'message' {
  record('computed key')
  return 'message'
}

export function standardDecorators(): string {
  const key = 'message'
  const instance = new Widget()
  const initial = instance.level
  instance.level = 5
  instance.scaled = 7
  try { registerLater() } catch { record('late initializer rejected') }
  const invalid = (): number => 4
  try {
    // @ts-expect-error Validate runtime rejection of a decorator implemented in JavaScript.
    @invalid class Invalid {}
  } catch { record('invalid replacement rejected') }
  const baseLayer = Base[Symbol.metadata]?.['layer'] === 'base'
  const ownLayer = Widget[Symbol.metadata]?.['layer'] === 'widget'
  const inheritedLayer = Widget[Symbol.metadata]?.[storedKey] === 'original'
  const original = trace + new Decorated().label + '/' + instance[key]('hello') + '/' + initial + '/' + instance.level +
    '/' + instance[symbolKey]() + '/' + instance.scaled + '/' + baseLayer + '/' + ownLayer + '/' + inheritedLayer
  return original + '/' + lexicalDecorators.call('outer') + '/' + decoratedHeritage()
}

function lexicalDecorators(this: string): string {
  let events = ''
  let readSecret: (instance: Result) => number = () => -1
  function field(receiver: string, read: (instance: Result) => number) {
    events += 'member ' + receiver + '/'
    readSecret = read
    return (value: undefined, context: ClassFieldDecoratorContext<Result, number>): void => {}
  }
  function key(receiver: string, part: string): string {
    events += part + ' ' + receiver + '/'
    return part
  }
  function generic<T>(value: T): void { events += typeof value + '/' }
  function reference(): typeof generic {
    events += 'reference/'
    return generic
  }
  @(generic<unknown>)
  @(reference()<unknown>)
  class Result {
    #secret = 42;
    // @ts-expect-error The key is computed at runtime, and this refers to the enclosing function.
    [key(this, 'before')] = 1;
    @field(this as unknown as string, (instance: Result) => instance.#secret)
    decorated = 2;
    // @ts-expect-error The key is computed at runtime, and this refers to the enclosing function.
    [key(this, 'after')] = 3;
  }
  return events + readSecret(new Result())
}

function decoratedHeritage(): string {
  let events = ''
  function markClass(label: string) {
    events += label + '/'
    return (value: unknown): void => {
      events += 'applied/'
    }
  }
  function anonymousBase() {
    events += 'base/'
    return class {}
  }
  // An anonymous class returned directly and an anonymous function in a heritage clause have empty names.
  @markClass('declaration')
  class Declared extends anonymousBase() {
    static baseName = super.name
  }
  const Expression = (@markClass('expression') class extends (function (this: any, value = 2) {
    this.input = value + 1
  } as any) {
    static baseName = super.name
  })
  try {
    @markClass('invalid')
    class Invalid extends ((() => {}) as any) {
      @markClass('must not evaluate')
      field = 1
    }
  } catch (error) {
    events += (error instanceof TypeError ? 'TypeError' : 'other error') + '/'
  }
  const direct = (@markClass('anonymous') class extends class {} { static baseName = super.name })
  const input = new Expression().input
  return events + '[' + Declared.baseName + '][' + Expression.baseName + '][' + direct.baseName + ']' + input
}

@decorateClass('outer')
@decorateClass('inner')
class Decorated extends Base {
  static { record('static block ' + (this === replacement)) }
}

interface Widget {
  message(input: string): string
}

@mark('widget')
class Widget extends Base {
  @decorateField #secret: string = 'secret'

  @decorateAccessor accessor level: number = 2

  @decorateMethod
  [propertyKey()](input: string): string { return input + ':' + this.label + ':' + this.#secret }

  @verifySymbol [symbolKey](): string { return this.#secret }

  storage = 0
  @scaleGetter get scaled(): number { return this.storage }
  @adjustSetter set scaled(input: number) { this.storage = input }
}
