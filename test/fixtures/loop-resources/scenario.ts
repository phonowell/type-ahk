let trace = ''

class Resource {
  constructor(readonly label: string) {
    trace += '+' + label
  }

  [Symbol.dispose](): void {
    trace += '-' + this.label
  }

  async [Symbol.asyncDispose](): Promise<void> {
    trace += '<' + this.label
    await Promise.resolve()
    trace += '>' + this.label
  }
}

function synchronous(): string {
  let index = 0
  for (using resource = new Resource('head'); index < 2; index++) {
    trace += '[' + resource.label + index + ']'
    if (index === 0) continue
  }
  function* inputs(): Generator<Resource, undefined, undefined> {
    try {
      yield new Resource('a')
      yield new Resource('b')
    } finally {
      trace += 'sync-close'
    }
    return undefined
  }
  for (using item of inputs()) {
    trace += item.label
    if (item.label === 'a') continue
    break
  }
  return trace
}

export async function loopResources(): Promise<string> {
  trace = ''
  const sync = synchronous()
  let index = 0
  for (await using resource = new Resource('async-head'); index < 1; index++) {
    trace += resource.label
    await Promise.resolve()
    break
  }
  async function* inputs(): AsyncGenerator<Resource, undefined, undefined> {
    try {
      yield new Resource('c')
      yield new Resource('d')
    } finally {
      await Promise.resolve()
      trace += 'async-close'
    }
    return undefined
  }
  try {
    for await (await using item of inputs()) {
      trace += item.label
      if (item.label === 'c') continue
      throw 'thrown'
    }
  } catch (error) {
    trace += '/' + (error as string)
  }
  return sync + '/' + trace
}
