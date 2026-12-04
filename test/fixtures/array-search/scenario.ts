export function arraySearch(): string {
  const sparse = [1, , 3, 1]
  const reduced = sparse.reduce<number>((sum, value, index, source) => sum + value! * index + (source === sparse ? 0 : 100), 0)
  const reverse = sparse.reduceRight((text, value) => text + value, '')
  const mutating = [1, 2, 3]
  const mutation = mutating.reduce((sum, value, index) => {
    if (index === 0) {
      mutating.length = 2
    } else {
      mutating.push(100, 200)
    }
    return sum + value
  }, 0)
  let empty = false
  try {
    const noValues: number[] = []
    noValues.reduce((a, b) => a + b)
  } catch (error) {
    empty = error instanceof TypeError
  }
  const anyArray: any = sparse
  const dynamic = anyArray.reduce((a: number, b: number) => a + b, 0)
  return `${reduced}/${reverse}/${mutation}/${empty}/${dynamic}/${sparse.some(x => x === undefined)}/` +
    `${sparse.every(x => x! > 0)}/${sparse.findIndex(x => x === undefined)}/${sparse.findLast(x => x! > 1)}/` +
    `${sparse.findLastIndex(x => x === 1)}/${sparse.includes(undefined)}/${[NaN].includes(NaN)}/` +
    `${sparse.indexOf(undefined)}/${sparse.indexOf(1, -2)}/${sparse.lastIndexOf(1)}/${sparse.lastIndexOf(1, -2)}/` +
    `${sparse.at(-2)}/${sparse.at(-9)}`
}
