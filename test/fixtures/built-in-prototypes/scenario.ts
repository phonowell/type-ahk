function identity(value: number): number { return value }
function primitivePrototype(value: number | boolean | string | bigint | symbol): unknown {
  return Object.getPrototypeOf(value)
}

function stringHasOwn(value: string, key: string): boolean {
  // @ts-expect-error TypeScript declares an object receiver, but ECMAScript boxes strings.
  return Object.hasOwn(value, key)
}

class ByteSubclass extends Uint8Array {
  constructor() {
    super(1)
    this[0] = 511
  }
}

export function builtInPrototypes(): string {
  const bytes = new ByteSubclass()
  let indices = ''
  for (const index in bytes) indices += index
  if (indices !== '0' || Object.keys(ByteSubclass.prototype).length) throw new Error('prototype indices')
  if (bytes[0] !== 255 || new Uint8Array(bytes.buffer)[0] !== 255) throw new Error('subclass byte storage')
  for (const primitive of [Symbol, BigInt]) {
    const instance = Reflect.construct(function () {}, [], primitive)
    if (Object.getPrototypeOf(instance) !== primitive.prototype) throw new Error('primitive newTarget')
    let blocked = false
    try { Reflect.construct(primitive, []) } catch (error) { blocked = error instanceof TypeError }
    if (!blocked) throw new Error('new primitive')
  }
  const sparse = [1, , 3]
  const primitive = primitivePrototype(1) === Number.prototype && primitivePrototype(false) === Boolean.prototype &&
    primitivePrototype('text') === String.prototype && primitivePrototype(1n) === BigInt.prototype &&
    primitivePrototype(Symbol('test')) === Symbol.prototype
  const reference = Object.getPrototypeOf(sparse) === Array.prototype && Object.getPrototypeOf([]) === Array.prototype &&
    Object.getPrototypeOf(identity) === Function.prototype && Object.getPrototypeOf(() => '') === Function.prototype &&
    Object.getPrototypeOf(/x/) === RegExp.prototype && Object.getPrototypeOf(/y/) === RegExp.prototype &&
    Object.getPrototypeOf(Promise.resolve(1)) === Promise.prototype && Object.getPrototypeOf(Promise.resolve(2)) === Promise.prototype
  const roots = Object.getPrototypeOf(Array.prototype) === Object.prototype &&
    Object.getPrototypeOf(Function.prototype) === Object.prototype && Object.getPrototypeOf(Object.prototype) === null
  const array = Object.hasOwn(sparse, 0) && !Object.hasOwn(sparse, 1) && Object.hasOwn(sparse, '2') && Object.hasOwn(sparse, 'length')
  const string = stringHasOwn('😀', '0') && stringHasOwn('😀', '1') &&
    !stringHasOwn('😀', '2') && !stringHasOwn('😀', '01') && stringHasOwn('😀', 'length')
  let rejected = ''
  try { Object.getPrototypeOf(null) } catch { rejected += 'null' }
  try { Object.getPrototypeOf(undefined) } catch { rejected += '/undefined' }
  return `${primitive}/${reference}/${roots}/${array}/${string}/${rejected}/${builtInSubclasses()}/${wrappedSubclasses()}`
}

function builtInSubclasses(): string {
  class RecordValue extends Object { field = 'object' }
  class EmptyFunction extends Function { label = 'empty' }
  class Text extends String {}
  class Flag extends Boolean {}
  class Amount extends Number {}
  class Stamp extends Date {
    getTime(): number { return super.getTime() + 1 }
  }
  class Pattern extends RegExp {}
  class Problem extends Error {}
  class Items<T> extends Array<T> {
    label = 'array'
    describe(): string { return this.label }
  }
  class Digits extends Items<number> {}

  const object = new RecordValue()
  const empty = new EmptyFunction()
  const invoke = empty as unknown as () => undefined
  const text = new Text('hello')
  if (new Text(' a ').trim() !== 'a' || Object.getOwnPropertyDescriptor(text, 'length')?.value !== 5)
    throw new Error('String subclass properties')
  const flag = new Flag(1)
  const amount = new Amount('4')
  const stamp = new Stamp(100)
  const pattern = new Pattern(/a/g)
  const issue = new Problem('bad', { cause: 42 })
  const error = describeError(issue)
  const list = new Digits(2)
  list[0] = 4
  const after = list.push(6)
  const old = list[0]++
  const last = list.pop()
  const identity = list instanceof Digits && list instanceof Items && list instanceof Array
  const bases = Object.getPrototypeOf(list) === Digits.prototype &&
    Object.getPrototypeOf(Digits.prototype) === Items.prototype &&
    Object.getPrototypeOf(Items.prototype) === Array.prototype &&
    Object.getPrototypeOf(Text.prototype) === String.prototype
  return `${object.field}/${object instanceof Object}/${empty.label}/${typeof empty}/${invoke()}/${empty instanceof Function}/` +
    `${text.valueOf()}:${text.length}:${text instanceof String}/${flag.valueOf()}:${flag instanceof Boolean}/` +
    `${amount.valueOf()}:${amount.toString()}:${amount instanceof Number}/${stamp.getTime()}:${stamp instanceof Date}/` +
    `${pattern.source}:${pattern.test('ba')}:${pattern.lastIndex}:${pattern instanceof RegExp}/` +
    `${error}:${issue.message}:${issue.cause}:${issue.toString()}:${issue instanceof Error}/` +
    `${after}:${old}:${last}:${list.length}:${list[0]}:${list[1]}:${list.label}:${identity}:${bases}/${dynamicArray(list)}`
}

function describeError(error: Error): string {
  const description = `${error.message}:${error.cause}:${error.toString()}`
  error.message = 'updated'
  return description
}

function dynamicArray(value: any): string {
  const previous = value.label
  value.label += '!'
  value[2] = 8
  const has = 'label' in value && 'describe' in value && !('missing' in value) && !(1 in value) && 2 in value
  const own = Object.hasOwn(value, 'label') && !Object.hasOwn(value, 'describe')
  let keys = ''
  for (const key in value) keys += key + ','
  const copy = { ...value }
  return previous + ':' + value.describe() + ':' + value.length + ':' + has + ':' + own + ':' + keys + ':' + copy.label
}

function wrappedSubclasses(): string {
  class Problem extends TypeError {
    label = 'problem'
    describe(): string { return super.toString() + '/' + this.label }
  }
  const issue = new Problem('invalid', Object.create({ cause: 7 }))
  const message = Object.getOwnPropertyDescriptor(issue, 'message')
  const cause = Object.getOwnPropertyDescriptor(issue, 'cause')
  const error = issue instanceof Problem && issue instanceof TypeError && issue instanceof Error &&
    Object.getPrototypeOf(Problem) === TypeError && Object.getPrototypeOf(Problem.prototype) === TypeError.prototype &&
    message?.value === 'invalid' && message.enumerable === false && cause?.value === 7 && cause.enumerable === false

  class Formatter extends Intl.NumberFormat {
    label = 'amount'
    describe(value: number): string { return super.format(value) + '/' + this.label }
  }
  const formatter = new Formatter('en', { useGrouping: false })
  const intl = formatter instanceof Formatter && formatter instanceof Intl.NumberFormat &&
    Object.getPrototypeOf(Formatter.prototype) === Intl.NumberFormat.prototype

  class Base {
    value: number
    constructor(value: number) { this.value = value }
  }
  let calls = ''
  const Wrapped = new Proxy(Base, {
    get(target, key, receiver) {
      if (key === 'prototype') calls += 'prototype/'
      return Reflect.get(target, key, receiver)
    },
    construct(target, args, newTarget) {
      calls += newTarget === Child ? 'child' : 'other'
      return Reflect.construct(target, args, newTarget)
    },
  })
  class Child extends Wrapped {}
  const child = new Child(9)
  return issue.describe() + '/' + error + '/' + formatter.describe(1234) + '/' + intl + '/' +
    child.value + '/' + (child instanceof Child) + '/' + (Object.getPrototypeOf(Child) === Wrapped) + '/' + calls
}
