let trace = ''

class Resource {
  constructor(private id: string) {
    trace += '+' + id
  }

  async [Symbol.asyncDispose](): Promise<void> {
    trace += '<' + this.id
    await Promise.resolve()
    trace += '>' + this.id
    if (this.id === 'X') throw 'async failure'
  }

  [Symbol.dispose](): void {
    trace += '-' + this.id
    if (this.id === 'Y') throw 'sync failure'
  }
}

class SyncResource {
  [Symbol.dispose](): void {
    trace += '-sync'
  }
}

class DisposalFailure {
  error!: string
  suppressed!: unknown
}

export async function asyncDisposal(): Promise<string> {
  trace = ''
  async function scoped(): Promise<string> {
    using normal = new Resource('A')
    await using older = await Promise.resolve(new Resource('B'))
    await using sync = new SyncResource(), newest = new Resource('C')
    trace += '.'
    await Promise.resolve()
    return trace
  }

  function bad(): Resource {
    throw 'initializer'
  }

  async function partial(): Promise<void> {
    await using saved = new Resource('D'), missing = bad()
  }

  async function suppressed(): Promise<void> {
    using first = new Resource('Y')
    await using second = new Resource('X')
    throw 'body failure'
  }

  async function* generator(): AsyncGenerator<string, string, undefined> {
    await using resource = new Resource('G')
    yield 'open'
    return 'done'
  }

  const before = await scoped()
  try {
    await partial()
  } catch (caught) {
    trace += '!' + (caught as string)
  }
  try {
    await suppressed()
  } catch (caught) {
    const outer = caught as DisposalFailure
    const nested = outer.suppressed as DisposalFailure
    trace += '!' + outer.error + '/' + nested.error + '/' + (nested.suppressed as string)
  }
  repeat: for (let index = 0; index < 3; index++) {
    await using resource = new Resource('L' + index)
    if (index === 0) continue repeat
    break repeat
  }
  const iterator = generator()
  await iterator.next()
  const stopped = await iterator.return('closed')
  return before + '/' + trace + '/' + stopped.value
}
