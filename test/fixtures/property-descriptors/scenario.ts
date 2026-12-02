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
  return `${errors}${keys}${descriptor?.value as string}/${descriptor?.writable}/${child.computed}/${copied.hidden}/${copiedSymbol?.value as string}`
}
