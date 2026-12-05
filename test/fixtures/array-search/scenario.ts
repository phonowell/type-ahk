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
  const cyclic: any[] = [1]
  cyclic.push(cyclic, 2)
  const joined = [1, , null, [2, 3]].join('|')
  const flattened = [1, , [2, , [3]]].flat(2).join()
  const mapped = sparse.flatMap((value, index, source) => [source === sparse ? value : 0, , index]).join()
  const growing = [1]
  const coercedIndex = { valueOf() { growing.push(2); return -1 } }
  const snapshot = growing.at(coercedIndex as unknown as number)
  const noInitial = [1, , 3, ,].reduceRight((a, b) => a! - b!)
  const explicitUndefined = [1, , 3].reduce<undefined>((sum, value, index) => {
    if (sum !== undefined || value !== index + 1) throw new Error('Unexpected reduction input')
    return undefined
  }, undefined) === undefined
  return `${reduced}/${reverse}/${mutation}/${empty}/${dynamic}/${sparse.some(x => x === undefined)}/` +
    `${sparse.every(x => x! > 0)}/${sparse.findIndex(x => x === undefined)}/${sparse.findLast(x => x! > 1)}/` +
    `${sparse.findLastIndex(x => x === 1)}/${sparse.includes(undefined)}/${[NaN].includes(NaN)}/` +
    `${sparse.indexOf(undefined)}/${sparse.indexOf(1, -2)}/${sparse.lastIndexOf(1)}/${sparse.lastIndexOf(1, -2)}/` +
    `${sparse.at(-2)}/${sparse.at(-9)}/${joined}/${cyclic.join(':')}/${flattened}/${mapped}/${snapshot}/${noInitial}/${explicitUndefined}`
}
