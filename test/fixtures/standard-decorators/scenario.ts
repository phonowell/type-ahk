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
  return trace + new Decorated().label + '/' + instance[key]('hello') + '/' + initial + '/' + instance.level +
    '/' + instance[symbolKey]() + '/' + instance.scaled + '/' + baseLayer + '/' + ownLayer + '/' + inheritedLayer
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
