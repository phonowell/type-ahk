function equal(left: unknown, right: unknown): boolean { return left == right }
function zero(): number { return 0 }

export function numberSpecial(): string {
  const positiveZero = zero()
  const negativeZero = -positiveZero
  const positive = 1 / positiveZero
  const negative = 1 / negativeZero
  const nan = positiveZero / negativeZero
  const zeros = Object.is(positiveZero, 0) && !Object.is(negativeZero, 0) &&
    Object.is(positiveZero / negative, -0) && Object.is(negativeZero % 3, -0) && negativeZero === 0
  const invalid = Number.isNaN(nan) && Number.isNaN(positive - positive) &&
    Number.isNaN(0 * positive) && Number.isNaN(1 % positiveZero)
  const power = positiveZero ** positiveZero === 1 &&
    Object.is(negativeZero ** 3, -0) && negativeZero ** -3 === Number.NEGATIVE_INFINITY &&
    Number.isNaN((-1) ** Infinity) && Number.isNaN((-2) ** 0.5) &&
    0.5 ** -Infinity === Number.POSITIVE_INFINITY
  const facts = Object.is(NaN, Number.NaN) && Object.is(nan, NaN) &&
    !Number.isFinite(positive) && Number.isFinite(0) && !Number.isFinite('1') &&
    !Number.isNaN('bad') && nan !== nan && !(nan <= 0) && !(nan >= 0) && !nan && !!positive
  const conversions = (positive | 0) === 0 && (nan | 0) === 0 && (~negative) === -1 &&
    equal(positive, '+Infinity') && equal(negative, '-Infinity') && equal(positive, '1e500') &&
    !equal(nan, 'NaN') && !equal(positive, 99n)
  const huge = 1e308 * 1e308
  return `${positive}/${negative}/${nan}/${negativeZero}/${huge}/${zeros}/${invalid}/${power}/${facts}/${conversions}`
}
