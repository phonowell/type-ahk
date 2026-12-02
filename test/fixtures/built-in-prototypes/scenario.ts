function identity(value: number): number { return value }
function primitivePrototype(value: number | boolean | string | bigint | symbol): unknown {
  return Object.getPrototypeOf(value)
}

function stringHasOwn(value: string, key: string): boolean {
  // @ts-expect-error TypeScript declares an object receiver, but ECMAScript boxes strings.
  return Object.hasOwn(value, key)
}

export function builtInPrototypes(): string {
  const sparse = [1, , 3]
  const primitive = primitivePrototype(1) === Number.prototype && primitivePrototype(false) === Boolean.prototype &&
    primitivePrototype('text') === String.prototype && primitivePrototype(1n) === BigInt.prototype &&
    primitivePrototype(Symbol('test')) === Symbol.prototype
  const reference = Object.getPrototypeOf(sparse) === Array.prototype && Object.getPrototypeOf([]) === Array.prototype &&
    Object.getPrototypeOf(identity) === Function.prototype && Object.getPrototypeOf(() => '') === Function.prototype &&
    Object.getPrototypeOf(/x/) === RegExp.prototype && Object.getPrototypeOf(/y/) === RegExp.prototype &&
    Object.getPrototypeOf(Promise.resolve(1)) === Promise.prototype && Object.getPrototypeOf(Promise.resolve(2)) === Promise.prototype
  const roots = Object.getPrototypeOf(Array.prototype) === Object.prototype &&
    Object.getPrototypeOf(Function.prototype) === Object.prototype && Object.getPrototypeOf(Object.prototype) === null
  const array = Object.hasOwn(sparse, 0) && !Object.hasOwn(sparse, 1) && Object.hasOwn(sparse, '2') && Object.hasOwn(sparse, 'length')
  const string = stringHasOwn('😀', '0') && stringHasOwn('😀', '1') &&
    !stringHasOwn('😀', '2') && !stringHasOwn('😀', '01') && stringHasOwn('😀', 'length')
  let rejected = ''
  try { Object.getPrototypeOf(null) } catch { rejected += 'null' }
  try { Object.getPrototypeOf(undefined) } catch { rejected += '/undefined' }
  return `${primitive}/${reference}/${roots}/${array}/${string}/${rejected}`
}
