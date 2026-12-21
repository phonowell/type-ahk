export function collectionText(): string {
  return arrayChanges() + '\n' + stringChanges()
}

function shape(list: (number | undefined)[]): string {
  const parts: string[] = []
  for (let i = 0; i < list.length; i++) parts.push(i in list ? String(list[i]) : '-')
  return parts.join(',')
}

function arrayChanges(): string {
  const list = [1, , 3, 4]
  const reference = list
  const shifted = list.shift()
  const newLength = list.unshift(0, 1)
  const removed = list.splice(1, 2, 5)
  const reversed = list.reverse() === reference
  list.copyWithin(1, 0, 2)
  list.fill(8, -2, -1)
  const sparse = [1, , 3]
  const copied = sparse.toSpliced(0, undefined as never, 6)
  const replaced = sparse.with(-1, 9)
  const reversedCopy = sparse.toReversed()
  const overlap = [1, , 3, 4]
  overlap.copyWithin(1, 0, 3)
  const dynamic: any = [2, 3]
  dynamic.splice(1, 1, 4)
  let bounds = false
  try { sparse.with(Infinity, 0) } catch (error) { bounds = error instanceof RangeError }
  return [shifted, newLength, shape(removed), reversed, shape(reference),
    shape(copied), shape(replaced), shape(reversedCopy), shape(sparse), shape(overlap),
    shape(Array.of(2, 3)), shape(dynamic), bounds, (sparse as any).toSpliced().length,
    (sparse as any).splice().length, sparse.splice(undefined as never).length].join('/')
}

function stringChanges(): string {
  const pattern = /a/g
  pattern.lastIndex = 2
  const matchedAt = 'xaba'.search(pattern)
  const sticky = /a/y
  sticky.lastIndex = 1
  const trace: number[] = []
  const replaced = 'baaa'.replace(sticky, (match, index: number) => {
    trace.push(index)
    return match.toUpperCase()
  })
  const isolated = '\ud800e\u0301'
  let invalidForm = false
  try { 'text'.normalize('nfc' as 'NFC') } catch (error) { invalidForm = error instanceof RangeError }
  let invalidCodePoint = false
  try { String.fromCodePoint(1.25) } catch (error) { invalidCodePoint = error instanceof RangeError }
  const raw = { raw: { 0: 'a', 1: 'b', 2: 'c', length: 3 } }
  const stringValue = String
  const boxed = new stringValue(42)
  const rawFunction = stringValue.raw
  const checkEscape = (parts: TemplateStringsArray) => parts[0] === undefined && parts.raw[0] === '\\u{z}'
  if (!checkEscape`\u{z}`) throw new Error('invalid cooked template escape')
  let tagged = ''
  try {
    stringValue.raw = () => 'replaced'
    tagged = String.raw`prefix ${1}`
  } finally {
    stringValue.raw = rawFunction
  }
  return [matchedAt, pattern.lastIndex, replaced, trace.join(','), sticky.lastIndex,
    'aba'.replace('a', 'x'), 'aba'.replace(/a/g, 'x'), 'a1b2'.replace(/(\d)/g, '[$1]'),
    '\uFEFF text \u3000'.trimStart(), '\uFEFF text \u3000'.trimEnd(),
    'e\u0301'.normalize(), 'é'.normalize('NFD'), '⑴'.normalize('NFKC'),
    isolated.normalize().charCodeAt(0), isolated.normalize().charCodeAt(1),
    isolated.isWellFormed(), isolated.toWellFormed(), '🌏'.isWellFormed(), invalidForm,
    String.fromCharCode(0x10041, -65470, 0xd83c, 0xdf0f), String.fromCodePoint(65, 0x1f30f),
    String.fromCodePoint(0xd800).charCodeAt(0), invalidCodePoint,
    'ababa'.lastIndexOf('aba'), 'ababa'.lastIndexOf('aba', 1), 'ababa'.lastIndexOf('aba', NaN),
    'ababa'.lastIndexOf('', -1), 'ababa'.lastIndexOf('', 99), 'x'.concat('y', 'z', 'α'),
    String.raw(raw, '1', '2', 'unused'), String.raw(raw, '1'), stringValue(12), boxed.valueOf(),
    stringValue.fromCodePoint(0x1f30f), stringValue === String, stringValue.prototype === String.prototype,
    String.prototype.constructor === stringValue, tagged].join('/')
}
