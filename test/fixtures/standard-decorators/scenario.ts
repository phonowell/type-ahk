let trace = ''
function record(message: string): void { trace += message + '/' }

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
  return trace + new Decorated().label + '/' + instance[key]('hello') + '/' + initial + '/' + instance.level
}

@decorateClass('outer')
@decorateClass('inner')
class Decorated extends Base {
  static { record('static block ' + (this === replacement)) }
}

interface Widget {
  message(input: string): string
}

class Widget extends Base {
  @decorateField #secret: string = 'secret'

  @decorateAccessor accessor level: number = 2

  @decorateMethod
  [propertyKey()](input: string): string { return input + ':' + this.label + ':' + this.#secret }
}
