type Settings = { hidden?: string; visible?: string; amount?: number; computed?: number }

export function propertyDescriptors(): string {
  const base: Settings = { hidden: 'inherited', visible: 'base' }
  const child = Object.create(base, { hidden: { value: 'own' } }) as Settings
  let errors = ''
  try { child.hidden = 'reassigned' } catch { errors += 'write/' }
  try { delete child.hidden } catch { errors += 'delete/' }
  try { Object.defineProperty(child, 'hidden', { enumerable: true }) } catch { errors += 'configure/' }
  Object.defineProperty(base, 'computed', {
    get: function (this: Settings): number { return (this.amount ?? 0) * 2 },
    set: function (this: Settings, value: number): void { this.amount = value + 1 },
    enumerable: true,
  })
  child.computed = 5
  const symbol = Symbol('kind')
  Object.defineProperty(child, symbol, { value: 'symbol', enumerable: true, writable: true })
  const copied = { ...child }
  let keys = ''
  for (const key in child) keys += key + '/'
  const descriptor = Object.getOwnPropertyDescriptor(child, 'hidden')
  const copiedSymbol = Object.getOwnPropertyDescriptor(copied, symbol)
  const locked = { zero: 0, nan: 0 }
  Object.defineProperties(locked, { zero: { value: -0, writable: false, configurable: false },
    nan: { value: NaN, writable: false, configurable: false } })
  Object.defineProperty(locked, 'nan', { value: NaN })
  try { Object.defineProperty(locked, 'zero', { value: 0 }) } catch { errors += 'zero/' }

  let reads = 0
  const source = { get observed(): number { reads += 1; return reads }, retained: true }
  const { observed, ...rest } = source
  const restWorks = observed === 1 && reads === 1 && rest.retained && !Object.hasOwn(rest, 'observed')
  return `${errors}${keys}${descriptor?.value as string}/${descriptor?.writable}/${child.computed}/${copied.hidden}/${copiedSymbol?.value as string}/${restWorks}/${inheritedDescriptors()}/${arrayLengthCoercion()}`
}

function inheritedDescriptors(): string {
  const descriptor = new Boolean(false)
  Object.defineProperty(Boolean.prototype, 'value', { value: 42, configurable: true })
  Object.defineProperty(Boolean.prototype, 'enumerable', { value: true, configurable: true })
  try {
    const record = {}
    Object.defineProperty(record, descriptor as unknown as string, descriptor)
    const data = Reflect.getOwnPropertyDescriptor(record, 'false')
    const receiver = { amount: 9 }
    const error = new Error('sample')
    Object.defineProperty(Error.prototype, 'sample', {
      get(this: { amount: number }) { return this.amount },
      set(this: { amount: number }, value: number) { this.amount = value },
      configurable: true,
    })
    try {
      const inherited = Reflect.has(error, 'sample') && !Object.hasOwn(error, 'sample')
      const before = Reflect.get(error, 'sample', receiver)
      const wrote = Reflect.set(error, 'sample', 10, receiver)
      return `${data?.value}/${Object.keys(data ?? {}).join(',')}/${Object.keys(record).join(',')}/${inherited}/${before}/${wrote}/${receiver.amount}`
    } finally {
      Reflect.deleteProperty(Error.prototype, 'sample')
    }
  } finally {
    Reflect.deleteProperty(Boolean.prototype, 'value')
    Reflect.deleteProperty(Boolean.prototype, 'enumerable')
  }
}

function arrayLengthCoercion(): string {
  const items = [1, 2, 3]
  let hints = ''
  const length = {
    [Symbol.toPrimitive](hint: string) {
      hints += hint + '/'
      Object.defineProperty(items, 'length', { writable: false })
      return 0
    },
  }
  const changed = Reflect.set(items, 'length', length)
  const descriptor = Object.getOwnPropertyDescriptor(items, 'length')
  return `${hints}${changed}/${items.length}/${descriptor?.writable}`
}
