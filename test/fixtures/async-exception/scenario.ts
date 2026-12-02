export async function asyncExceptions(): Promise<string> {
  let trace = ''

  async function recovered(): Promise<string> {
    let value = 'early'
    try {
      try {
        await Promise.reject('reject')
      } finally {
        await Promise.resolve()
        trace += 'a'
      }
    } catch (reason) {
      trace += reason as string
      value = await Promise.resolve('saved')
      return value
    } finally {
      value = await Promise.resolve('changed')
      trace += value
    }
    return value
  }

  async function overrideReturn(): Promise<string> {
    try {
      await Promise.resolve()
      throw 'discarded'
    } finally {
      return await Promise.resolve('returned')
    }
  }

  async function overrideError(): Promise<string> {
    try {
      return 'discarded'
    } finally {
      await Promise.reject('overridden')
    }
  }

  async function nested(): Promise<string> {
    try {
      try {
        await Promise.reject('original')
      } catch {
        await Promise.resolve()
        throw 'rethrow'
      } finally {
        trace += 'b'
      }
    } catch (reason) {
      return reason as string
    }
    return 'wrong'
  }

  const saved = await recovered()
  const returned = await overrideReturn()
  const error = await overrideError().catch((reason: unknown) => reason as string)
  const rethrown = await nested()
  outer: for (let index = 0; index < 4; index++) {
    try {
      for (let inner = 0; inner < 2; inner++) {
        await Promise.resolve()
        trace += inner
        if (inner === 0) continue
        if (index === 0) continue outer
        break outer
      }
    } finally {
      const step = await Promise.resolve(index)
      trace += '[' + step + ']'
    }
  }
  return saved + '/' + returned + '/' + error + '/' + rethrown + '/' + trace
}
