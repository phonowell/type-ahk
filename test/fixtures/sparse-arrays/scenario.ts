export function sparseArrays(): string {
  const source = [, 'a', undefined, , 'b']
  delete source[1]
  const copy = ['', ...source, , 'end']
  const mapped = source.map((value, index) => (value ?? '?') + index)
  let visits = ''
  source.forEach((_, index) => { visits += `${index}` })
  const selected = source.filter((value) => value !== undefined)
  let iterated = ''
  for (const value of source) iterated += value ?? '.'
  return `${source.length}/${0 in source}/${1 in source}/${2 in source}/${1 in copy}/${6 in copy}/${0 in mapped}/${mapped[2]}/${visits}/${selected[0]}/${iterated}`
}
