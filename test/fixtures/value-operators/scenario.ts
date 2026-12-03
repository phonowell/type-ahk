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

export function stringOperations(missing: boolean): string {
  const boxed = new String('abc')
  const maybe = missing ? undefined : boxed
  const text = ' A😀ba '
  const end = Number.POSITIVE_INFINITY
  const coercible = {
    label: 'custom',
    toString() { return this.label },
  }
  let changing = 'apple'
  const starts = changing.startsWith((changing = 'pear', 'a'))
  const readable: string | String = missing ? 'x' : boxed
  let symbolError = ''
  const opaque: unknown = Symbol('implicit')
  try {
    symbolError = `${opaque}`
  } catch (error) {
    symbolError = error instanceof TypeError ? 'TypeError' : 'other'
  }
  return `${typeof boxed}|${boxed instanceof String}|${typeof readable}|${boxed.length}|${boxed[1]}|` +
    `${boxed.valueOf()}|${maybe?.slice(-2)}|${String()}|${String(undefined)}|${String(boxed)}|` +
    `${String(Symbol('explicit'))}|${symbolError}|${coercible}|${[1, null, ['x']]}|${{}}|` +
    `${text['length']}|${text[50]}|${text.at(-2)}|${text.charAt(end)}|${text.charCodeAt(2)}|` +
    `${text.codePointAt(2)}|${text.codePointAt(3)}|${text.charCodeAt(-1)}|` +
    `${text.slice(2, -2)}|${text.substring(5, 1)}|${text.substring(-end, end)}|` +
    `${text.indexOf('😀')}|${text.indexOf('', end)}|${text.indexOf('a', 6)}|${text.includes('a')}|` +
    `${text.startsWith('a', 1)}|${text.endsWith('a', 6)}|${text.trim()}|${starts}|${(12).toString()}|${false.toString()}`
}
