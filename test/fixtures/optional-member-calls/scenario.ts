interface Target {
  text: string
  method?(argument: string): { result: string }
}

class Widget {
  readonly prefix: string

  constructor(prefix: string) {
    this.prefix = prefix
  }

  show(value: string): string {
    return this.prefix + value
  }
}

export async function optionalMemberCalls(): Promise<string> {
  let trace = ''
  const present = {
    text: 'R',
    method(argument: string): { result: string } {
      trace += 'm'
      return { result: this.text + argument }
    },
  }
  function receiver(enabled: boolean): Target | undefined {
    trace += 'r'
    return enabled ? present : undefined
  }
  function key(): 'method' {
    trace += 'k'
    return 'method'
  }
  async function argument(): Promise<string> {
    trace += 'a'
    return '!'
  }
  const missing = receiver(false)?.[key()]?.(await argument()).result
  const computed = receiver(true)?.[key()]?.(await argument()).result
  const parentheses = (receiver(true)?.method)?.('?').result
  const skipped = (receiver(false)?.method)?.(await argument()).result
  const empty: Target = { text: 'empty' }
  const absent = empty.method?.(await argument()).result

  const getter = {
    get callback(): ((argument: string) => string) | undefined {
      trace += 'g'
      return undefined
    },
  }
  const getterResult = getter.callback?.(await argument())
  const widget = (): Widget | undefined => new Widget('C')
  const classResult = widget()?.show?.(await argument())
  const mapped = ['x'].map?.((item) => item + 'y')[0]
  const numberSource = (enabled: boolean): { value(): number } | undefined =>
    enabled ? { value() { trace += 'n'; return 1 } } : undefined
  const skippedNumber = numberSource(false)?.value()!.toString
  const numberMethod = numberSource(true)?.value()!.toString
  const uniqueMethod = numberMethod === (0).toString
  const renderedNumber = numberMethod!.call(12, 10)
  return trace + '/' + (computed ?? '') + (parentheses ?? '') + (classResult ?? '') + (mapped ?? '') +
    '/' + (missing ?? '-') + (skipped ?? '-') + (absent ?? '-') + (getterResult ?? '-') +
    '/' + (skippedNumber === undefined) + '/' + uniqueMethod + '/' + renderedNumber
}
