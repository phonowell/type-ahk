export function recordOperations(): string {
  const assigned = Object.assign(new Object(), '123')
  if (assigned[0] !== '1' || assigned[2] !== '3') throw new Error('assigned string indices')
  const state = { first: 1, second: 2 }
  Object.preventExtensions(state)
  state.first = 3
  Object.defineProperty(state, 'second', { writable: false })
  if (Reflect.set(state, 'second', 4) || Object.values(state).join() !== '3,2') throw new Error('record slot update')
  const context = { value: 17, read() { return this.value } }
  if ((context?.read)() !== 17) throw new Error('grouped optional reference')
  let trace = ''
  function key(value: string): string {
    trace += value
    return value
  }
  const source: Record<string, string> = { b: 'B', A: 'A' }
  function change(): string {
    source.b = 'later'
    return 'new'
  }
  const mixed: Record<string, string> = {
    '20': 'twenty', [key('a')]: 'a', ...source,
    [key('2')]: change(), ...source, b: 'final',
  }
  const copy = { ...source, [key('z')]: change() }
  for (const name in mixed) {
    trace += '/' + name
    if (name === 'a') delete mixed.A
  }
  return trace + '/' + mixed.b + '/' + copy.b + '/' +
    ('A' in mixed ? 'bad' : 'gone') + '/' + (mixed.A ?? 'missing') + '/' + spreadAndKeys() + '/' +
    dynamicMembers() + '/' + enumerate({ a: 1, b: 2 }) + '/' + enumerate([, 'x']) + '/' +
    enumerate(null) + '/' + enumerate('😃') + '/' + enumerate(2) + '/' + spreadClassFields()
}

function spreadClassFields(): string {
  const symbol = Symbol('field')
  const computed: any = 'computed'
  class Base {
    base = 'base'
    #secret = 'secret'
    get accessor() { return this.#secret }
  }
  class Example extends Base {
    field = 'field';
    [computed] = 'computed';
    [symbol] = 'symbol';
    [6] = 'six'
    static field = 'static'
    static check() { return this.field }
    constructor(public parameter: string) { super() }
  }
  const fromClass = { ...new Example('parameter') }
  const statics = { ...Example }
  const indexed: Record<number, boolean> = { 0x6: true }
  const inherited = { ...fromClass }
  const child = Object.create(inherited) as typeof inherited
  const own = fromClass.hasOwnProperty
  const shadowed = { hasOwnProperty: () => 'shadowed' }
  return String([Object.keys(fromClass), fromClass[symbol], Object.keys(statics), statics.field,
    indexed[0x6], indexed['6'], indexed[7], fromClass.hasOwnProperty('base'), own.call(child, 'base'),
    fromClass.hasOwnProperty('accessor'), fromClass.hasOwnProperty(symbol), shadowed.hasOwnProperty()])
}

function enumerate<T>(value: T): string {
  let keys = ''
  for (const key in value) keys += key
  return keys
}

function lookup<T extends Record<K, number>, K extends string>(object: T, name: K): number {
  return 1 + object[name]
}

function spreadAndKeys(): string {
  let trace = ''
  const tag = Symbol('tag')
  const dynamic: any = {
    [Symbol.toPrimitive](hint: string) { trace += hint + '/'; return tag },
  }
  const source: { ignored?: string; first: string } = {
    get first() { trace += 'get/'; delete source.ignored; return 'first' },
    ignored: 'obsolete',
  }
  const flag = trace.length > 0
  const list = ['item', , 'last']
  const result: Record<PropertyKey, unknown> = {
    [dynamic]: 'symbol', ...source, ...list, ...flag && { skip: true }, ...(() => 1),
  }
  const withMethod = { ...source, [dynamic]() { return this.first } } as
    typeof source & Record<PropertyKey, () => string>
  class WithKey { [dynamic]() { return 'method' } }
  const values = [result[dynamic], result[0], result[1], result[2], result.first, result.ignored, result.skip,
    withMethod[dynamic](), new WithKey()[dynamic](), lookup({ value: 4 }, 'value')]
  return trace + String(values)
}

function dynamicMembers(): string {
  let trace = ''
  const original = {
    name: 'record',
    get greet() {
      trace += 'get/'
      return this.speak
    },
    speak(word: string) { return this.name + ':' + word },
  }
  let opaque: any = original
  const greeting = opaque.greet((opaque = { name: 'changed' }, trace += 'arg/', 'hello'))
  opaque = original
  opaque['name'] = (opaque = {}, 'updated')
  opaque = original
  const tag: any = {
    name: 'tag',
    run(strings: TemplateStringsArray, value: string) { return this.name + ':' + strings[0] + value },
  }
  const tagged = tag.run`value=${opaque.name}`
  const items: any = [1, , 3]
  items[0]++
  items['4'] = 4
  const missing: any = null
  missing?.greet(trace += 'unreachable')
  class Kind {
    name = 'class'
    check() { return this.name }
    static [Symbol.hasInstance](value: any) { return value?.name === 'updated' }
  }
  const instance: any = new Kind()
  const matcher = {
    name: 'updated',
    [Symbol.hasInstance](value: any) { return this.name === value.name },
  }
  let invalidOperands = ''
  try { missing() } catch (error) { invalidOperands += error instanceof TypeError ? 'call/' : 'other/' }
  try { opaque instanceof missing } catch (error) { invalidOperands += error instanceof TypeError ? 'instance/' : 'other/' }
  const callback: any = (text: string) => 'call-' + text
  return `${trace}${greeting}|${tagged}|${items[0]}|${items.length}|${1 in items}|${3 in items}|${'length' in items}|` +
    `${instance.check()}|${opaque instanceof Kind}|${instance instanceof Kind}|${opaque instanceof matcher}|` +
    `${invalidOperands}${callback('yes')}`
}
