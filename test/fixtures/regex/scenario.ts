export function regex(): string {
  const pattern = /(?<head>[a-z]+)(?:-([0-9]+))?/gi
  const first = pattern.exec('ABC-7 xyz')!
  const second = pattern.exec(first.input)!
  const matchIndex = pattern.lastIndex
  const reset = !pattern.test(first.input) && pattern.lastIndex === 0
  const sticky = /x/y
  sticky.lastIndex = 2
  const success = sticky.test('abx')
  const failure = !sticky.test('x') && sticky.lastIndex === 0
  const dot = /a.b/s.test('a\nb')
  const search = /\/ver=([^/]+)/
  const version = 'path/ver=42/end'.match(search)!
  const absent = 'path'.match(search) === null
  const letters = /(a)/g
  letters.lastIndex = 50
  const all = 'a-a'.match(letters)!
  const empty = '😃'.match(/(?:)/gu)!
  const global = /(?<letter>a)(\d)/gd
  global.lastIndex = 2
  const iterator = 'a0 a1 a2'.matchAll(global)
  global.lastIndex = 8
  const matchA = iterator.next().value!
  const matchB = iterator.next().value!
  const matchDone = iterator.next().done && iterator.next().done
  const unicodeOffsets = Array.from('😃'.matchAll(/(?:)/gu), match => match.index).join(',')
  let nonglobal = false
  try { 'a'.matchAll(/a/) } catch (error) { nonglobal = error instanceof TypeError }
  const stringIterator = '中😃'[Symbol.iterator]()
  const characters = [stringIterator.next().value, stringIterator.next().value,
    stringIterator.next().done, stringIterator.next().done].join(',')
  return `${first[0]}/${first.groups!.head}/${first[2]}/${second[2]}/${second.index}/${matchIndex}/${reset}/${success}/${failure}/${dot}/${pattern.flags}/` +
    `${version[1]}/${version.index}/${absent}/${all}/${all.index}/${letters.lastIndex}/${empty.length}/` +
    `${matchA[0]}/${matchA.groups!.letter}/${matchA.indices![0]![0]}/${matchB.index}/${matchDone}/` +
    `${global.lastIndex}/${unicodeOffsets}/${nonglobal}/${characters}`
}
