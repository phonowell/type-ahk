// @ts-nocheck

export function uncheckedRecordExtension() {
  const record = { existing: 1 }
  const absent = record.extra
  record.extra = 3
  record.extra += 1
  return [absent === undefined, record.extra, Object.hasOwn(record, 'extra')].join('|')
}
export function uncheckedOperations() {
  const order = []
  const text = 'letters'
  const absent = null
  const actions = [
    () => absent.name,
    () => text.missing(order.push('argument')),
    () => text(order.push('argument')),
    () => { text.extra = order.push('assignment') },
    () => { text.extra += order.push('compound') },
    () => 'key' in text,
  ]
  for (const act of actions) {
    try { act() } catch (error) { order.push(error instanceof TypeError) }
  }
  return order.join(',')
}
