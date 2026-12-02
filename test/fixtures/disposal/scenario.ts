let trace = ''

class Resource {
  constructor(private id: string) {
    trace += '+' + id
  }
  [Symbol.dispose](): void {
    trace += '-' + this.id
    if (this.id === 'error') throw 'dispose'
  }
}

export function disposal(): string {
  trace = ''
  function withReturn(): string {
    using first = new Resource('A'), second = new Resource('B')
    using empty = null
    return trace
  }
  function failure(): never {
    throw 'init'
  }
  const before = withReturn()
  try {
    using done = new Resource('C'), missing = failure()
  } catch (error) {
    trace += '/' + (error as string)
  }
  for (let index = 0; index < 2; index++) {
    using resource = new Resource('D')
    continue
  }
  try {
    using bad = new Resource('error')
  } catch (error) {
    trace += '/' + (error as string)
  }
  return before + '/' + trace
}
