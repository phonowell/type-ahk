class Fields {
  first = 7
  second = 11
  method(): void {}
}

function keys(source: any): string {
  const result: string[] = []
  for (const key in source) result.push(key)
  return result.join(',')
}

export async function propertyEnumeration(): Promise<string> {
  const inherited = { shadowed: 1, tail: 2 }
  const item = Object.create(inherited)
  item.first = 3
  item[2] = 4
  item[1] = 5
  Object.defineProperty(item, 'shadowed', { value: 6 })
  const fields = new Fields()
  const typed = new Uint8Array([3, 9])
  const boxed = Object('hi')
  const properties = { first: 1, second: 2 }
  const visited: string[] = []
  for (const key in properties) {
    await Promise.resolve()
    visited.push(key)
    delete (properties as Partial<typeof properties>).second
  }
  let reads = 0
  const computed = { get first() { reads++; return 1 } }
  return [
    keys(item), keys(fields), keys(typed), keys(boxed), keys(null), keys(undefined),
    Object.keys(fields).join(','), Object.entries(typed).join(','), Object.values(boxed).join(','),
    Object.values(Object.assign({}, typed)).join(','), visited.join(','), Object.keys(computed).join(','), reads,
  ].join('|')
}
