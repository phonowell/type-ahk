interface Settings {
  window: { title: string }
  note?: string
}

export function nullish(useSettings: boolean): string {
  let trace = ''
  let pending: string | undefined
  function read(): Settings | null {
    trace += 'r'
    return useSettings ? { window: { title: 'window' } } : null
  }
  function other(): string {
    trace += 'o'
    return 'fallback'
  }
  function index(): number {
    trace += 'i'
    return 0
  }
  const title = read()?.window.title ?? other()
  const note = read()?.note ?? 'optional'
  const list: string[] | undefined = useSettings ? ['selected'] : undefined
  const item = list?.[index()] ?? 'missing'
  const callback = useSettings ? (input: string) => '[' + input + ']' : undefined
  const callbackResult = callback?.(other()) ?? 'skipped'
  function mark(input: string): string {
    trace += 'm'
    return input + '!'
  }
  const mapped = list?.map(mark)[0] ?? 'unmapped'
  const emptyValue = ''
  const zeroValue = 0
  const empty = emptyValue ?? 'wrong'
  const zero = zeroValue ?? 8
  const nil = null
  if (nil !== undefined && pending == null && list !== null && zero === 0) trace += 's'
  pending = 'ready'
  return trace + '/' + title + '/' + note + '/' + item + '/' + callbackResult + '/' + empty + '/' + pending! + '/' + mapped
}
