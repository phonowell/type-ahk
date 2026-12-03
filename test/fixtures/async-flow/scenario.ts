export function asyncFlow(): Promise<string> {
  let trace = ''
  async function job(start: string, end: string): Promise<string> {
    trace += start
    const value = await Promise.resolve(end)
    trace += value
    return trace
  }
  async function reject(): Promise<string> {
    return await Promise.reject('error')
  }
  async function cleanup(): Promise<string> {
    try {
      return 'early'
    } finally {
      throw 'cleanup'
    }
  }
  async function run(): Promise<string> {
    const first = job('a', 'c')
    const second = job('b', 'd')
    trace += 'X'
    await first
    await second
    const recovered = await reject().catch((error: unknown) => error as string)
    let value = ''
    value = await Promise.resolve(recovered + '!')
    return trace + '/' + value
  }
  async function branches(flag: boolean): Promise<string> {
    let path = ''
    if (await Promise.resolve(flag)) {
      const value = await Promise.resolve('t')
      path += value
    } else {
      if (flag) return 'unreachable'
      path += 'f'
    }
    {
      await Promise.resolve()
      path += '!'
    }
    return path
  }
  return run().then(async (value) => {
    const yes = await branches(true)
    const no = await branches(false)
    const unwound = await cleanup().catch((error: unknown) => error as string)
    return value + '/' + yes + '/' + no + '/' + unwound + '/' + await promiseMethods()
  })
}

async function promiseMethods(): Promise<string> {
  let trace = ''
  let resolveFirst: (value: string) => void = () => {}
  const first = new Promise<string>((resolve, reject) => {
    trace += 'executor/'
    resolveFirst = resolve
  })
  const second = new Promise<string>((resolve, reject) => {
    resolve('b')
    reject('ignored')
    throw 'ignored'
  })
  const ordered = Promise.all([first, second, 'c'])
  trace += 'before/'
  resolveFirst('a')
  const values = await ordered.finally(async () => {
    await Promise.resolve()
    trace += 'cleanup/'
  })
  const original = await Promise.reject('original').finally(() => {
    trace += 'reject/'
  }).catch((error: unknown) => error as string)
  const overridden = await Promise.resolve('unused').finally(() => Promise.reject('overridden'))
    .catch((error: unknown) => error as string)
  const empty = await Promise.all([])
  const settled = await Promise.allSettled([first, Promise.reject('reason'), 'last'])
  const firstResult = settled[0].status === 'fulfilled' ? settled[0].value : 'wrong'
  const secondResult = settled[1].status === 'rejected' ? settled[1].reason : 'wrong'
  const lastResult = settled[2].status === 'fulfilled' ? settled[2].value : 'wrong'
  const noSettlements = await Promise.allSettled([])
  const [[mappedValue], [, mappedError]] = await settleTuple(
    [Promise.resolve('mapped'), Promise.reject('mapped-error')] as const,
  )
  const inputs: any = [first, 'sync']
  for await (const value of inputs) trace += value + '/'
  return `${trace}${values[0]}${values[1]}${values[2]}/${original}/${overridden}/${empty.length}/${firstResult}/${secondResult}/${lastResult}/${noSettlements.length}/${mappedValue}/${mappedError}`
}

async function settleTuple<T extends readonly unknown[]>(inputs: T) {
  const results = await Promise.allSettled(inputs)
  return results.map(item => item.status === 'fulfilled'
    ? [item.value, undefined] : [undefined, String(item.reason)]) as
    { [K in keyof T]: [Awaited<T[K]>, undefined] | [undefined, string] }
}
