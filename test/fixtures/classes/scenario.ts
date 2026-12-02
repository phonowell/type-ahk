let trace = ''

class Base {
  static prefix = 'S'
  static {
    this.prefix += 'T'
  }
  #label = 'initial'
  field = this.mark('A')

  constructor(public readonly id: string) {
    this.#label = this.mark('B')
  }

  protected mark(letter: string): string {
    trace += letter
    return letter
  }

  get label(): string {
    return this.#label
  }

  set label(input: string) {
    this.#label = input
  }

  format(): string {
    return this.id + this.label
  }

  static banner(): string {
    return this.prefix
  }
}

class Derived extends Base {
  extra = this.mark('C')
  callback = () => this.extra

  constructor(id: string) {
    super(id)
    this.extra += this.mark('D')
  }

  override format(): string {
    return super.format() + this.callback()
  }
}

const Alternate = class Internal extends Derived {
  static label = 'alternate'

  override format(): string {
    return super.format() + '/' + Internal.label
  }
}

export function classes(): string {
  trace = ''
  const item = new Alternate('id')
  item.label = 'L'
  const parent: Base = item
  return Derived.banner() + '/' + trace + '/' + parent.format() + '/' + (parent instanceof Derived ? 'yes' : 'no')
}
