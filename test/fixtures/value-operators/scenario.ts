export function valueOperators(flag: boolean): string {
  let trace = ''
  function sideEffect(): string {
    trace += 's'
    return 'next'
  }
  let text: string | undefined = flag ? '' : undefined
  const left = text && sideEffect()
  const right = text || sideEffect()
  text ??= sideEffect()
  text ||= sideEffect()
  text &&= 'done'
  let score = 0
  const zeroText = '0'
  if (zeroText && !score && ['item']) score += 1
  score <<= 33
  score |= 8
  score ^= 1
  const bits = ~score
  const shifted = -1 >>> 1
  const opaque: unknown = flag ? 1 : false
  return trace + '/' + right + '/' + text + '/' +
    `${left}|${bits}|${shifted}|${typeof opaque}|${true}|${null}|${'😀'.length}|${0.1 + 0.2}`
}
