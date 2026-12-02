let trace = ''

function value(label: string, next: number): number {
  trace += label + '/'
  return next
}

class Base {
  protected counter = 1
  static level = 5
  get score(): number { return value('get', this.counter) }
  set score(next: number) { this.counter = value('set-' + next, next) }
  get fixed(): number { return this.counter }
}

const Derived = class extends Base {
  fixedWrite(input: number): number {
    // @ts-expect-error the write must throw at runtime
    return super.fixed = value('fixed-rhs', input)
  }
  next(): number {
    const old = super.score++
    const updated = ++super.score
    const sum = super.score += value('add', 3)
    const keep = super.score ||= value('unused', 10)
    ;[super.score] = [8]
    return old + updated + sum + keep + this.counter
  }
  static change(): number {
    return super.level += value('static-rhs', 2)
  }
}

export function superWrites(): string {
  trace = ''
  const instance = new Derived()
  const sum = instance.next()
  try {
    instance.fixedWrite(20)
  } catch {
    trace += 'rejected/'
  }
  const level = Derived.change()
  return trace + sum + '/' + level + '/' + Derived.level + '/' + Base.level
}
