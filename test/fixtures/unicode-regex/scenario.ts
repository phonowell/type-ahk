export function unicodeRegex(): string {
  const pattern = /(?<emoji>\u{1F600})([a-z]+)?()/duy
  pattern.lastIndex = 1
  const match = pattern.exec('😀')!
  const indices = match.indices!
  const full = indices[0]!
  const emoji = indices.groups!.emoji!
  const empty = indices[3]!
  const samePair = emoji === indices[1]
  const state = pattern.lastIndex
  const reset = !pattern.test('😀') && pattern.lastIndex === 0
  const letter = /^\p{Letter}+$/u.test('Å文')
  const set = /[\p{ASCII}&&\p{Letter}]+/v
  const intersection = set.exec('文AB')![0]!
  const stringSet = /[\q{ab|a}&&\q{ab|c}]/v.test('ab')
  const noIndices = /x/.exec('x')!.indices === undefined
  const separator = /./u.test('\u2028')
  const nonSeparator = /./u.test('\u0085')
  const space = /^[\s]+$/u.test('\uFEFF\u00A0')
  const word = /^[\S]+$/u.test('😀\u0085')
  const line = /^line$/um.test('left\u2028line\u2029right')
  const loneHigh = /\u{D800}/dgu
  const loneLow = /\uDC00/uy
  const subject = '\uD800\uDC00/\uD800/\uDC00'
  loneHigh.lastIndex = 1
  const highMatch = loneHigh.exec(subject)!
  const highOffset = highMatch.indices![0]!
  const highState = loneHigh.lastIndex
  const highReset = !loneHigh.test(subject) && loneHigh.lastIndex === 0
  loneLow.lastIndex = 1
  const lowReset = !loneLow.test(subject) && loneLow.lastIndex === 0
  loneLow.lastIndex = 5
  const lowMatch = loneLow.exec(subject)!
  return `${match[0]}/${full[0]}:${full[1]}/${emoji[0]}:${emoji[1]}/${empty[0]}:${empty[1]}/${indices[2] === undefined}/${samePair}/${state}/${reset}/${letter}/${intersection}/${stringSet}/${noIndices}/${separator}/${nonSeparator}/${space}/${word}/${line}/${pattern.unicode}/${pattern.hasIndices}/${set.unicodeSets}/${pattern.flags}/` +
    `${highMatch[0].charCodeAt(0)}:${highOffset[0]}:${highOffset[1]}:${highState}/${highReset}/${lowReset}/${lowMatch[0].charCodeAt(0)}:${lowMatch.index}:${loneLow.lastIndex}`
}
