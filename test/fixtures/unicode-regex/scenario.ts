export function unicodeRegex(): string {
  const longText = '😀'.repeat(600) + String.fromCharCode(0) + 'a'
  if (!/^\D+$/u.test(longText) || /^\D+$/u.test(longText + '8') || /\d/u.exec(longText + '8')?.index !== longText.length)
    throw new Error('character search past embedded zero')
  const pair = /(?:A|[\uD83C-\uD83D][\uDE00-\uDE02])/dg
  const paired = pair.exec('x😃😀')!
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
  const unicode17 = !/^\p{Bidi_Mirrored}$/u.test('\u2E62') && /^\P{Bidi_Mirrored}$/u.test('\u2E62') &&
    !/^\p{ID_Start}$/u.test('\u0558') && /^\P{ID_Start}$/u.test('\u0558') &&
    /^\p{General_Category=Unassigned}$/u.test('\u208F')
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
  return `${paired.indices![0]!.join(",")}/${pair.lastIndex}/${match[0]}/${full[0]}:${full[1]}/${emoji[0]}:${emoji[1]}/${empty[0]}:${empty[1]}/${indices[2] === undefined}/${samePair}/${state}/${reset}/${letter}/${unicode17}/${intersection}/${stringSet}/${noIndices}/${separator}/${nonSeparator}/${space}/${word}/${line}/${pattern.unicode}/${pattern.hasIndices}/${set.unicodeSets}/${pattern.flags}/` +
    `${highMatch[0].charCodeAt(0)}:${highOffset[0]}:${highOffset[1]}:${highState}/${highReset}/${lowReset}/${lowMatch[0].charCodeAt(0)}:${lowMatch.index}:${loneLow.lastIndex}/${wideCharacterSets()}`
}

function wideCharacterSets(): string {
  let text = String.fromCodePoint(0xdc00, 0, 0xd800, 65)
  for (let first = 0x10000; first < 0x30000; first += 4096) {
    const points: number[] = []
    for (let index = 0; index < 4096; index++) points[index] = first + index
    text += String.fromCodePoint.apply(null, points)
  }
  const set = /^\P{ASCII_Hex_Digit}+$/u
  const accepted = set.test(text.slice(0, 3) + text.slice(4))
  const standard = /^\S+$/.test(text)
  const rejected = !set.test(text)
  const lone = /[\uD800-\uDFFF]+/dgu
  const first = lone.exec(text)!
  const second = new RegExp(lone).exec(text)!
  const suffix = /[ab]{2,3}?$/du.exec('abbabba')!
  const lazy = /[ab]{2,3}?/du.exec('---aaa')!
  const units = /[\uD800-\uDFFF]/dg
  const firstUnit = units.exec('😀')!
  const secondUnit = units.exec('😀')!
  const match = /a/u.exec('a')!
  match.index = 3
  const descriptor = Object.getOwnPropertyDescriptor(match, 'index')!
  return [
    text.length, accepted, rejected, standard, text.charCodeAt(1),
    first.indices![0]!.join(','), second.index, lone.lastIndex,
    suffix[0], suffix.index, lazy[0], lazy.index,
    firstUnit[0].charCodeAt(0), firstUnit.index, secondUnit[0].charCodeAt(0), secondUnit.index,
    match.index, descriptor.writable, descriptor.enumerable, descriptor.configurable,
    Object.hasOwn(match, 'indices'),
  ].join(':')
}
