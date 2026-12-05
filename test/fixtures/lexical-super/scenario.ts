class Base {
  protected offset: number
  constructor(offset: number) { this.offset = offset }
  get value(): number { return this.offset }
  method(increment: number): number { return this.offset + increment }
  static get initial(): number { return 7 }
}

class Deferred extends Base {
  static first = super.initial
  static second: number
  static { this.second = super.initial + 1 }

  async run(): Promise<number> {
    const increment = await Promise.resolve(2)
    return super.method(increment)
  }

  *values(): Generator<number, void> {
    yield super.value
    yield super.method(3)
  }
}

class Captured extends Base {
  read(): () => number { return () => super.value }
}

export async function lexicalSuper(): Promise<string> {
  const deferred = new Deferred(10)
  const captured = new Captured(20).read()
  return [Deferred.first, Deferred.second, await deferred.run(), ...deferred.values(), captured()].join('/')
}
