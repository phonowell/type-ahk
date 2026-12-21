function compareNumerically(left: unknown, right: unknown): boolean {
  if (left === right) {
    if (left !== 0) return true
    return 1 / (left as number) === 1 / (right as number)
  }
  return left !== left && right !== right
}

export function globalMath(): string {
  for (const suffix of ['\ud800', '\udfff', String.fromCharCode(0), 'K']) {
    if (parseFloat('0.1e1' + suffix) !== 1 || parseInt('1Z' + suffix, 36) !== 71 ||
        !Number.isNaN(Number('1' + suffix))) throw new Error('numeric suffix')
  }
  const finite = isFinite
  const notANumber = isNaN
  const approximate = [Math.acos(0.4), Math.acosh(1.5), Math.asin(0.5), Math.asinh(31), Math.atan(3), Math.atanh(0.25),
    Math.atan2(1, -1), Math.cbrt(-50), Math.cosh(0.4), Math.exp(1.8), Math.expm1(1e-7), Math.log(23), Math.log10(23),
    Math.log1p(1e-7), Math.log2(23), Math.sinh(-0.4), Math.tanh(-0.4)]
  return [parseInt('  -0xz', 0), parseInt('-0xFFsuffix', 0), parseInt('250', 7), parseInt('111', 0x100000002),
    parseInt('ff!', 16), Object.is(Number.parseInt('-0'), -0), Object.is(Number.parseFloat('-0garbage'), -0),
    parseFloat('12.3e+7more'), parseFloat('17e+'), parseFloat('+Infinity!'), parseInt('9007199254740995'),
    isNaN('word' as never), isFinite('123' as never), Number.isInteger(2 ** 52),
    Number.isInteger(Infinity), Number.isSafeInteger(Number.MAX_SAFE_INTEGER), Number.isSafeInteger(2 ** 53),
    Object.is(Math.abs(-0), 0), Math.abs(NaN), Math.abs(-Infinity), Object.is(Math.sign(-0), -0), Math.hypot(3, 4),
    Math.hypot(NaN, Infinity), Math.hypot(), Math.min(), Math.max(), Object.is(Math.min(0, -0), -0),
    Object.is(Math.max(-0, 0), 0), Math.clz32(4), Math.clz32(NaN), Math.imul(0xffffffff, 4),
    Math.imul(0x7fffffff, 0x7fffffff), Math.fround(1 / 3), Math.pow(-2, 7),
    Math.PI > 3 && Math.PI < Math.SQRT2 * Math.E,
    compareNumerically(Math.abs(NaN), NaN), compareNumerically(Math.abs(-0), 0),
    compareNumerically(Math.abs(-Infinity), Infinity), compareNumerically(-0, 0),
    finite === isFinite, finite.name, notANumber.length, finite('8' as never), notANumber('bad' as never),
    ...approximate.map(x => x.toFixed(8))].join('/')
}
