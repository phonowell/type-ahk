let trace = ''

function log(value: string): string {
  trace += value + '/'
  return value
}

class Base {
  label = log('base-instance')
}

async function heritage(label: string): Promise<typeof Base> {
  log(label)
  await Promise.resolve()
  return Base
}

async function key(label: string, reject = false): Promise<string> {
  log(label)
  await Promise.resolve()
  if (reject) throw 'rejected'
  return label
}

class ModuleClass extends (await heritage('module-base')) {
  [await key('module-key')](): void {}
  static { log('module-static') }
}

type Input = { base: typeof Base; key: string }
function methodKey(input: Input): string { return input.key }

function* generate(): Generator<string, string, Input> {
  try {
    class Created extends (yield 'yield-base').base {
      [methodKey(yield 'yield-key')](): void {}
      static { log('yield-static') }
    }
    return new Created().label
  } finally {
    log('yield-finally')
  }
}

async function make(): Promise<typeof Base> {
  return class extends (await heritage('async-base')) {
    [await key('async-key')](): void {}
    static { log('async-static') }
  }
}

export async function suspendedClasses(): Promise<string> {
  log(new ModuleClass().label)
  const Class = await make()
  log(new Class().label)
  try {
    class Broken extends (await heritage('broken-base')) {
      [await key('broken-key', true)](): void {}
      [await key('skipped-key')](): void {}
      static { log('skipped-static') }
    }
    log(new Broken().label)
  } catch (error) {
    log(error as string)
  }
  const input = { base: Base, key: 'made' }
  const iterator = generate()
  log(iterator.next().value)
  log(iterator.next(input).value)
  log(iterator.next(input).value)
  const interrupted = generate()
  log(interrupted.next().value)
  log(interrupted.next(input).value)
  log(interrupted.return('stop').value)
  return trace
}
