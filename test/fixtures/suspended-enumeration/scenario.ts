export async function enumerateAsync(): Promise<string> {
  const values = ['A', , 'C']
  let trace = ''
  for (const value of await Promise.resolve(values)) {
    await Promise.resolve()
    trace += value ?? '_'
    if (value === 'A') values.push('D')
  }
  const record: Record<string, number> = { first: 1, second: 2, third: 3 }
  for (const key in record) {
    await Promise.resolve()
    trace += key
    if (key === 'first') delete record.second
  }
  return trace
}

function* characters(): Generator<string, string, string> {
  outer: for (const character of (yield 'string')) {
    const list = ['a', , 'c', 'd']
    for (const index in list) {
      if (index === '0') delete list[2]
      const sent = yield character + index
      if (sent === 'next') continue outer
      if (sent === 'end') break outer
    }
  }
  return 'done'
}

export function enumerateGenerator(): string {
  const iterator = characters()
  return iterator.next().value + '/' + iterator.next('😀中').value + '/' +
    iterator.next().value + '/' + iterator.next('next').value + '/' + iterator.next('end').value
}
