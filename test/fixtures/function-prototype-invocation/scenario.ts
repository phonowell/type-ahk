export function functionPrototypeInvocation(): string {
  function select() { return repeat }
  function repeat(_: TemplateStringsArray | null, count: number): number {
    if (!count) return 42
    return select()`${count - 1}`
  }
  if (repeat(null, 4000) !== 42) throw new Error('indirect tail recursion')
  class DerivedFunction extends Function {}
  const derived = new DerivedFunction('x', 'return x + 4')
  if (derived(3) !== 7 || derived.length !== 1 || Object.getPrototypeOf(derived) !== DerivedFunction.prototype)
    throw new Error('derived function')
  const expressions = [{ value: '2 + 5' }, { value: '8 - 1' }]
  const answers = expressions.map(item => Function('return ' + item.value)())
  if (answers.join() !== '7,7') throw new Error('literal record source')
  expressions[0]!.value = '17'
  const replaced = expressions.map(item => {
    try { return Function('return ' + item.value)() } catch { return 'unavailable' }
  })
  if (replaced[0] === 7 || replaced[1] !== 7) throw new Error('stale source candidate')
  const globals = globalThis as any
  const read = Function('return liveFixture()')
  globals.liveFixture = () => 17
  if (read() !== 17) throw new Error('global function lookup')
  delete globals.liveFixture
  let serial = 2
  const parameter = { toString() { return 'slot' + serial++ } }
  const sum = Function(parameter as any, parameter as any, 'return slot2 + slot3')
  if (serial !== 4 || sum(2, 5) !== 7) throw new Error('parameter sequence')
  Function('<!-- comment', '')
  const constructors = [Function, (async function () {}).constructor]
  for (const ctor of constructors) {
    try {
      ;(ctor as any)('#!\n_')
      throw new Error('accepted hashbang')
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error
    }
  }
  function combine(this: { base: number }, first = 1, second = 2): number {
    return this.base + first * 10 + second
  }

  const receiver = { base: 100 }
  const call = Function.prototype.call
  const uncurried = call.bind(combine)
  const bound = combine.bind(receiver, 4)
  const boundMath = Math.max.bind(undefined, 7)
  const boundArray = Array.bind(null, 2) as unknown as typeof Array
  const descriptor = Object.getOwnPropertyDescriptor(Function.prototype, 'apply')!
  let rejects = false
  try {
    combine.apply(receiver, 123 as any)
  } catch (failure: any) {
    rejects = failure.constructor === TypeError
  }
  return [
    typeof Function.prototype, (Function.prototype as any)() === undefined,
    combine.call === call, call.name, call.length, descriptor.value === combine.apply,
    descriptor.writable, descriptor.enumerable, descriptor.configurable,
    combine.apply(receiver, [3, 4]), combine.call(receiver, 3, 4), combine.apply(receiver, [, 6]), combine.apply(receiver, null as any),
    uncurried(receiver, 3, 8), bound(5), boundMath(3), boundMath.name, boundMath.length,
    Object.getPrototypeOf(boundMath) === Function.prototype, new boundArray().length, rejects, functionLengths(), functionNames(),
    constructedFunctions(), specializedFunctions(), evaluatedSource(), generatorFunctionPrototypes(), computedFunctionSources(), evalEnvironment(), hasInstance(), classSources(), boundLengths(), primitiveSources(),
  ].join('/')
}

function classSources(): string {
  class NativeSource {
    static run /* marker */ () {}
  }
  const DynamicSource = class {
    ['work'] /* marker */ () {}
  }
  for (const fn of [NativeSource.run, () => 1, NativeSource]) {
    for (const key of ['caller', 'arguments']) {
      let blocked = false
      try { (fn as any)[key] = {} } catch (error) { blocked = error instanceof TypeError }
      if (!blocked) throw new Error('restricted function property')
    }
  }
  let directBlocked = false
  try { (NativeSource as any).caller = {} } catch (error) { directBlocked = error instanceof TypeError }
  if (!directBlocked) throw new Error('direct class setter')
  const caller = Object.getOwnPropertyDescriptor(Function.prototype, 'caller')!
  const args = Object.getOwnPropertyDescriptor(Function.prototype, 'arguments')!
  let rejected = false
  try { void (NativeSource.run as any).caller } catch (error) { rejected = error instanceof TypeError }
  return [NativeSource.run.toString().includes('run /* marker */ ()'),
    DynamicSource.prototype.work.toString().includes("['work'] /* marker */ ()"),
    caller.get === args.set, caller.configurable, Object.isExtensible(caller.get!), rejected].join(':')
}

function hasInstance(): string {
  class Point {}
  const Bound = Point.bind(null)
  const match = { [Symbol.hasInstance](value: unknown) { return this === match && value === 3 } }
  const descriptor = Object.getOwnPropertyDescriptor(Function.prototype, Symbol.hasInstance)!
  const method = Function.prototype[Symbol.hasInstance]
  let rejected = false
  try { void ((3 as any) instanceof ({ [Symbol.hasInstance]: 1 } as any)) } catch (error) { rejected = error instanceof TypeError }
  return [new Point() instanceof Bound, method.call(Bound, new Point()), method.call({}, new Point()),
    method.call(Point, 3), (3 as any) instanceof match, rejected, method === descriptor.value,
    descriptor.writable, descriptor.enumerable, descriptor.configurable, method.name, method.length,
    Function.prototype instanceof Function].join(':')
}

function evalEnvironment(): string {
  const indirectEval = eval
  if (eval('#!') !== undefined || eval('#!ignored\n1') !== 1 || indirectEval('#!ignored\n2') !== 2) throw new Error("hashbang")
  function actualThis() { return eval('this') }
  function actualArguments(first: number) { return (() => eval('arguments[0]'))() }
  function ActualTarget() { return eval('new.target') }
  class Parent { method() { return 'parent' } }
  class Child extends Parent { method() { return eval('super.method()') } }
  class PrivateExample extends Parent {
    #amount = 5
    current = eval('this.#amount')
    // @ts-expect-error The super call is inside the eval source.
    constructor() { eval('super()') }
    read() { return eval('this.#amount += 2') }
    unknown() { return eval('this.#missing') }
  }
  const instance = new PrivateExample()
  let executed = false
  let syntax = false
  try { new (class { field = eval('executed = true; () => arguments') })() }
  catch (error) { syntax = error instanceof SyntaxError }
  if (executed || !syntax) throw new Error('class initializer arguments')
  let classErrors = 0
  try { instance.unknown() } catch (error) { if (error instanceof SyntaxError) classErrors++ }
  try { new (class { field = eval('arguments') })() } catch (error) { if (error instanceof SyntaxError) classErrors++ }
  let caught = false
  try { actualArguments.call(null, eval('return new.target')) } catch (error) { caught = error instanceof SyntaxError }
  const receiver = {}
  return [actualThis.call(receiver) === receiver, actualArguments(7), ActualTarget() === undefined,
    Reflect.construct(ActualTarget, []) === ActualTarget, new Child().method(), caught,
    instance.current, instance.read(), classErrors].join(':')
}

function computedFunctionSources(): string {
  function make(name: string) {
    return new Function(`return class Custom${name} extends ${name} {}`)()
  }
  const Bytes = make('Uint8Array')
  const Doubles = make('Float64Array')
  const selected = [true, false].map(flag => Function('value', flag ? 'return value + 1' : 'return value * 2')(4))
  return [new Bytes([3])[0], Bytes.BYTES_PER_ELEMENT, new Doubles([1.5])[0], Doubles.BYTES_PER_ELEMENT,
    Object.getPrototypeOf(Bytes) === Uint8Array, selected.join(',')].join(':')
}

function specializedFunctions(): string {
  const callbacks = [async function () {}, function* () {}, async function* () {}]
  const outcomes: string[] = []
  for (const callback of callbacks) {
    const prototype = Object.getPrototypeOf(callback)
    const Constructor = prototype.constructor
    const instance = Constructor()
    let rejected = false
    try { Reflect.construct(instance, []) } catch (error) { rejected = error instanceof TypeError }
    outcomes.push([Constructor.name, callback.constructor === Constructor, Object.getPrototypeOf(instance) === prototype,
      Object.getPrototypeOf(Constructor) === Function, rejected].join(','))
  }
  return outcomes.join('|')
}

function evaluatedSource(): string {
  let count = 3
  const result = eval('let step = 2; count += step; { count * 4; }')
  const declaration = eval('let count = 10; count')
  const empty = eval('const unused = 8')
  const conditional = eval('90; if (false) 91;')
  const loop = eval('let sum = 0; outer: for (let i = 1; i <= 3; i++) { if (i === 2) continue outer; sum += i; }')
  const branch = eval('switch (count) { case 5: 19; break; default: 20; }')
  const cleanup = eval('try { throw 1; } catch (error) { error + 6; } finally { count += 1; }')
  const indirect = globalThis.eval
  const alias = eval
  let calleeRuns = 0
  const realm = (void (calleeRuns++), eval)('this')
  const visibility = alias('typeof count')
  let rejected = false
  try { eval('const = 1') } catch (error) { rejected = error instanceof SyntaxError }
  return [result, count, declaration, empty === undefined, conditional === undefined, loop, branch, cleanup,
    indirect(17 as never), indirect('') === undefined, realm === globalThis, visibility, calleeRuns, rejected].join(',')
}

function constructedFunctions(): string {
  const offset = 40
  const add = Function('left', 'right = 2', 'return left + right')
  const implicit = new Function('return this')
  const strict = Function('"use strict"; return this')
  const initialize = Function('value', 'this.value = value')
  const instance = Reflect.construct(initialize, [9])
  const Alias = Function
  let rejected = false
  try { Function('x x', 'return x') } catch (error) { rejected = error instanceof SyntaxError }
  return [
    Function.prototype.constructor === Function, globalThis.Function === Function,
    Function.name, Function.length, Object.getPrototypeOf(add) === Function.prototype, add.prototype.constructor === add,
    add.length, add.name, add(6), add(6, 3), implicit() === globalThis, strict() === undefined,
    Function('return typeof offset')(), initialize.prototype === Object.getPrototypeOf(instance), instance.value,
    Alias()() === undefined, rejected, Function('a', 'return a').toString().replaceAll('\n', '|'), offset,
  ].join(':')
}

function functionNames(): string {
  function declared() {}
  const arrow = () => 1
  const explicit = function original() {}
  const [fromArray = () => 2, FromClass = class {}] = [] as [(() => number)?, (typeof Native)?]
  const { other: fromObject = function* () {} } = {} as { other?: () => Generator }
  function defaults(value = function () {}) { return value.name }
  let assigned: (() => number) | undefined
  assigned ??= () => 3
  let evaluations = 0
  const symbol = Symbol('key')
  function key() { evaluations += 1; return symbol }
  const object = { [key()]: class {}, ['literal']() {}, get value() { return 1 } }
  const Custom = class { static name() { return 'custom' } }
  const Ordinary = class { static field = function () {}; [symbol]() {} }
  const descriptor = Object.getOwnPropertyDescriptor(arrow, 'name')!
  let rejected = false
  try { (arrow as any).name = 'reassigned' } catch (error) { rejected = error instanceof TypeError }
  const deleted = delete (assigned as any).name
  return [declared.name, declared.bind(null).name, arrow.name, explicit.name, fromArray.name, FromClass.name,
    fromObject.name, defaults(), assigned.name, deleted, Object.hasOwn(assigned, 'name'), evaluations, object[symbol].name,
    object.literal.name, Object.getOwnPropertyDescriptor(object, 'value')!.get!.name, Native.name, Native.method.name,
    Custom.name(), Ordinary.field.name, Ordinary.prototype[symbol].name, descriptor.value,
    descriptor.writable, descriptor.enumerable, descriptor.configurable, rejected].join(',')
}

class Native {
  constructor(_first: number, _second?: number) {}
  method(_first: number, _second = 0, ..._rest: number[]) {}
  static method(_first: number, _second?: number) {}
  get value() { return 1 }
}

function functionLengths(): string {
  function declared(this: { value: number }, _first: number, _second?: number) { return this.value }
  const arrow = ({ value }: { value: number }, next = 1) => value + next
  const record = { method(_first: number, _second: number, ..._rest: number[]) {} }
  const Key = 'computed'
  const Inline = class {
    constructor(_first: number, _second = 1) {}
    async *method(_first: number, _second: number,) { yield _first + _second }
    [Key](_first: number, _second?: number, _third?: number) {}
  }
  const method = Inline.prototype.method
  const descriptor = Object.getOwnPropertyDescriptor(method, 'length')!
  const discard = function (_first: number) {} as any
  const removed = delete discard.length && discard.length === 0 && !Object.hasOwn(discard, 'length')
  return [declared.length, declared.bind({ value: 1 }, 3).length, arrow.length, record.method.length,
    Native.length, Native.prototype.method.length, Native.method.length,
    Object.getOwnPropertyDescriptor(Native.prototype, 'value')!.get!.length,
    Inline.length, method.length, Inline.prototype[Key].length, descriptor.value, descriptor.enumerable,
    descriptor.writable, descriptor.configurable, Object.getOwnPropertyNames(method).includes('length'), removed].join(',')
}
function generatorFunctionPrototypes(): string {
  function* ordinary() { yield 1 }
  async function* asynchronous() { yield 1 }
  const make = () => function* () { yield 2 }
  let effects = 0
  const viaCall = Function.call(++effects, 'x', 'return x + 2')
  if (effects !== 1 || viaCall(4) !== 6) throw new Error('Function.call arguments')
  let Generator = Object.getPrototypeOf(ordinary).constructor
  const generated = Generator('x', 'y', 'yield x + y')
  if (generated.name !== 'anonymous' || generated.length !== 2 || generated(2, 3).next().value !== 5)
    throw new Error('literal generator')
  Generator = () => 42
  if (Generator('yield 1') !== 42) throw new Error('replaced constructor')
  const first = make()
  const second = make()
  const old = (asynchronous as any).prototype
  const descriptor = Object.getOwnPropertyDescriptor(ordinary, 'prototype')!
  const ordinaryInstance = ordinary()
  ;(asynchronous as any).prototype = null
  const asyncInstance = asynchronous()
  if (Object.getPrototypeOf(old).constructor !== Object.getPrototypeOf(asynchronous)) throw new Error("generator constructor")
  const replacement = { value: 3 }
  ;(ordinary as any).prototype = replacement
  const empty = (ordinary as any).constructor('')
  return [descriptor.writable, descriptor.enumerable, descriptor.configurable,
    Object.getPrototypeOf(ordinaryInstance) === descriptor.value,
    Object.getPrototypeOf(ordinary()) === replacement,
    Object.getPrototypeOf(asyncInstance) === Object.getPrototypeOf(old),
    (first as any).prototype !== (second as any).prototype,
    Object.getPrototypeOf(first()) === (first as any).prototype,
    Object.getPrototypeOf(empty()) === empty.prototype].join('/')
}

function boundLengths(): string {
  function fn(...args: number[]) { return args.length }
  Object.defineProperty(fn, 'length', { value: 3.66, configurable: true })
  const fractional = fn.bind(null, 1).length
  delete (fn as any).length
  const inherited = Object.create(Function.prototype)
  Object.defineProperty(inherited, 'length', { value: 42 })
  Object.setPrototypeOf(fn, inherited)
  return [fractional, fn.bind(null).length].join('/')
}

function primitiveSources(): string {
  let observed = 0
  let params = 'a,b'
  const body = { toString() { observed++; return 'return a + b' } }
  const fn = Function(params, body as any)
  const empty = Function('a,b,c', null as any)
  const noValue = Function(void (observed++) as any)
  return [fn(3, 4), empty.length, noValue() === undefined, observed].join('/')
}
