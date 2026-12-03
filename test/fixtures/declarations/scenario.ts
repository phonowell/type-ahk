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

export default function (): string {
  Local.count += 1
  const next = Local.Inner.inc()
  const recursive: Recursive<number> = { value: 12, child: { value: { value: 13 } } }
  const copied: Recursive<number> = carry(retain(recursive))
  const preserved = copied === recursive && copied.child?.value.value === 13
  return identity(Local.label()) + '/' +
    (next === 11 && Mode.Dynamic === 6 && Mode[0] === 'First' && preserved ? 'yes' : 'no')
}
