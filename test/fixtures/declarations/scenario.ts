function initial(): number {
  return 6
}

enum Mode {
  First,
  Second = 4,
  Third,
  Dynamic = initial(),
  Text = 'text',
}

const enum Offset {
  Initial = 9,
}

namespace Local {
  export let count = Offset.Initial
  export namespace Inner {
    export function inc(): number {
      return ++count
    }
  }
}

namespace Local {
  export function label(): string {
    return Mode[Mode.Third] + '/' + Mode.Text
  }
}

namespace Alias {
  export import Inner = Local.Inner
}

function identity<T>(value: T): T
function identity<T>(value: T): T {
  return value
}

interface Recursive<T> {
  value: T
  child?: Recursive<Recursive<T>>
}

function retain<T>(value: Recursive<T>): Recursive<T> {
  return value
}

function carry(value: any): any {
  return [value][0]
}

class Indexed {
  [key: string]: number
  static [key: string]: unknown
  total = 9
}

declare let unboundFixtureValue: number
declare function unboundFixtureCall(value: number): void

function ambientReferences(): boolean {
  if (typeof unboundFixtureValue !== 'undefined') return false
  let evaluations = 0
  let failures = 0
  function evaluate(): number { return ++evaluations }
  try { unboundFixtureCall(evaluate()) } catch { ++failures }
  try { unboundFixtureValue = evaluate() } catch { ++failures }
  try { unboundFixtureValue += evaluate() } catch { ++failures }
  return evaluations === 1 && failures === 3
}

export default function (): string {
  Local.count += 1
  const next = Alias.Inner.inc()
  const recursive: Recursive<number> = { value: 12, child: { value: { value: 13 } } }
  const copied: Recursive<number> = carry(retain(recursive))
  const key: string = identity('total')
  const preserved = copied === recursive && copied.child?.value.value === 13 && new Indexed()[key] === 9
  const asserted = (42 as never) === 42
  return identity(Local.label()) + '/' +
    (next === 11 && Mode.Dynamic === 6 && Mode[0] === 'First' && preserved && asserted && ambientReferences() ? 'yes' : 'no')
}
