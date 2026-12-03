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
  return `${first[0]}/${first.groups!.head}/${first[2]}/${second[2]}/${second.index}/${matchIndex}/${reset}/${success}/${failure}/${dot}/${pattern.flags}/` +
    `${version[1]}/${version.index}/${absent}/${all}/${all.index}/${letters.lastIndex}/${empty.length}`
}
