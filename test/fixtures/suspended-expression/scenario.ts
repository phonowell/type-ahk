let stored = 0

export async function asyncExpression(): Promise<string> {
  let trace = ''
  let counter = 0
  function mark(tag: string): number {
    trace += tag
    return ++counter
  }
  async function pause(tag: string, value: number): Promise<number> {
    mark(tag)
    await Promise.resolve()
    return value
  }
  function pair(first: number, second: number): string {
    return first + ':' + second
  }
  const sum = mark('a') + await pause('b', 8) * mark('c')
  const joined = pair(mark('d'), await pause('e', 5))
  const array = [10, 20]
  let active = array
  let index = 0
  async function replacement(): Promise<number> {
    active = [30, 40]
    index = 9
    return await pause('f', 50)
  }
  active[index++] = await replacement()
  async function mutate(): Promise<number> {
    array[1] = 100
    return await pause('g', 2)
  }
  array[1] += await mutate()
  stored = 1 + await pause('h', 3)

  const yes = (): boolean => true
  const no = (): boolean => false
  const miss = (): string | undefined => undefined
  const text = (): string | undefined => 'keep'
  const skipped = no() && (await pause('wrong', 0)) > 0
  const shortcut = yes() || (await pause('wrong', 0)) > 0
  const chosen = yes() ? `t${await pause('i', 3)}` : `${await pause('wrong', 0)}`
  const fill = miss() ?? ('m' + await pause('j', 2))
  let existing = text()
  existing ??= 'w' + await pause('wrong', 0)
  const absent = (): number[] | undefined => undefined
  const optional = absent()?.[await pause('wrong', 0)]

  const data = [1, 2]
  async function spreadEnd(): Promise<number> {
    data.push(99)
    return await pause('k', 6)
  }
  const spread = [...data, await spreadEnd()]
  const record = {
    callback(value: number): string { return 'old' + value },
    number: await pause('l', 4),
  }
  async function replaceMethod(): Promise<number> {
    record.callback = (value: number) => 'new' + value
    return await pause('m', 7)
  }
  const called = record.callback(await replaceMethod())
  const nested = await Promise.resolve(await pause('n', 5))
  let loop = 0
  for (let k = 1 + await pause('o', 0), end = await pause('p', 3); k < await Promise.resolve(end); k += await Promise.resolve(1)) {
    loop += k
  }
  try {
    throw `caught${await pause('q', 9)}`
  } catch (error) {
    trace += error as string
  }
  return `${trace}/${sum}/${joined}/${array[0]}/${array[1]}/${active[0]}/${index}/${stored}/${skipped}/${shortcut}/${chosen}/${fill}/${existing}/${optional}/${spread.length}/${spread[2]}/${record.number}/${called}/${nested}/${loop}`
}

function* calculate(): Generator<number, string, number> {
  let count = 0
  const array = [++count, yield (yield 10) + ++count, ++count]
  const selected = (yield 20) > 0 ? yield 30 : yield 40
  const skipped = count > 0 || (yield 50) > 0
  return `${array[0]}/${array[1]}/${array[2]}/${selected}/${skipped}/${count}`
}

export function yieldExpression(): string {
  const iterator = calculate()
  return iterator.next().value + '/' + iterator.next(5).value + '/' + iterator.next(6).value +
    '/' + iterator.next(1).value + '/' + iterator.next(7).value
}
