export async function suspendedIterator(): Promise<string> {
  let trace = ''

  function* source(tag: string): Generator<string, string, undefined> {
    try {
      yield 'a'
      yield 'b'
    } finally {
      trace += '[' + tag + ']'
      if (tag === 'cleanup') throw 'cleanup'
      if (tag === 'yield') yield 'closing'
    }
    return 'done'
  }

  async function consume(tag: string): Promise<string> {
    try {
      outer: for (const value of await Promise.resolve(source(tag))) {
        await Promise.resolve()
        trace += value
        if (value === 'a') continue outer
        if (tag === 'body') throw 'body'
        if (tag === 'return') return 'returned'
        break outer
      }
    } catch (error) {
      return error as string
    }
    return 'broke'
  }

  async function preserveError(): Promise<string> {
    try {
      for (const value of source('cleanup')) {
        await Promise.resolve()
        throw value
      }
    } catch (error) {
      return error as string
    }
    return 'wrong'
  }

  function* forward(producer: Generator<string, string, undefined>): Generator<string, string, undefined> {
    for (const item of producer) {
      yield item
    }
    return 'forwarded'
  }

  const broke = await consume('break')
  const threw = await consume('body')
  const returned = await consume('return')
  const cleanup = await consume('cleanup')
  const original = await preserveError()
  const producer = source('yield')
  const consumer = forward(producer)
  const first = consumer.next().value
  const closed = consumer.return('consumer closed').value
  const production = producer.next()
  return broke + '/' + threw + '/' + returned + '/' + cleanup + '/' + original + '/' +
    first + '/' + closed + '/' + (production.done ? 'done' : 'wrong') + '/' + trace
}
