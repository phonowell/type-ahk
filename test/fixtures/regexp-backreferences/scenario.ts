export function regexpBackreferences(): string {
  const numbered = /^(a)?b\1$/
  const named = /^(?<piece>a)?b\k<piece>$/du
  const missing = named.exec('b')
  const matched = named.exec('aba')
  const empty = /^(?<empty>a*)b\k<empty>$/d.exec('b')
  const forward = /^\1(a)$/u
  const literal = /^[\x01]\\1$/
  const numberedResult = `${numbered.test('b')}/${numbered.test('aba')}/${numbered.test('ab')}`
  const namedResult = `${named.test('ab')}/${missing?.indices?.groups?.piece === undefined}/${matched?.groups?.piece === 'a'}`
  const indicesResult = `${matched?.indices?.groups?.piece?.[1] === 1}/${empty?.indices?.groups?.empty?.[1] === 0}`
  return `${numberedResult}/${namedResult}/${indicesResult}/${forward.test('a')}/${literal.test('\x01\\1')}/${named.source === '^(?<piece>a)?b\\k<piece>$'}`
}
