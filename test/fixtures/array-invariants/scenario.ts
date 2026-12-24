function repeated(input: number[]): number {
  let sum = 0
  for (let pass = 0; pass < 5; pass++) {
    const copy = input.slice()
    const values = copy.map((v, i, a) => {
      if (i === 0) {
        a[1] = v + 4
        delete a[2]
        a.push(90)
      }
      return v * 2
    })
    sum += values.reduce((s, x) => s + x, 3)
  }
  return sum
}

function rounding(input: number[]): number {
  let total = 9007199254740992
  for (let i = 0; i < 9; i++) total += input.reduce((s, x) => s + x, 0)
  return total
}

export function arrayInvariants(): string {
  const nums = [1, 2, 3, 4]
  delete nums[1]
  const first = repeated(nums)
  nums[0] = 7
  const second = repeated(nums)
  const empty = repeated([])
  const rounded = rounding([1])
  let reads = 0
  const source = [1, 2, 3]
  Object.defineProperty(source, '0', { get() { return ++reads }, configurable: true })
  const getters = repeated(source)
  let constructors = 0
  const custom = [2, 1, 4]
  Object.defineProperty(custom, 'constructor', { get() { constructors++; return Array }, configurable: true })
  const species = repeated(custom)
  const search = searches()
  let inherited = 0
  Object.defineProperty(Array.prototype, '1', { configurable: true, get() { return ++inherited }, set(v: number) {} })
  let result = 0
  try { result = repeated(nums) } finally { Reflect.deleteProperty(Array.prototype, '1') }
  return [search, first, second, empty, rounded, nums.join(','), getters, reads, species, constructors, result, inherited].join('/')
}

function searches(): string {
  const values: (number | string | boolean)[] = ['7', true, 7, -0, NaN, 7]
  const hits = [values.indexOf(7), values.indexOf(0), values.indexOf(1), values.lastIndexOf(7),
    values.indexOf(7, -2), values.includes(7), values.indexOf(NaN), values.includes(NaN)]
  const changed = [1, 2]
  const start = { valueOf() { changed.push(9); return 0 } }
  hits.push(changed.indexOf(9, start as unknown as number))
  const gap = [2, 3, 4]
  delete gap[1]
  hits.push(gap.indexOf(4), gap.includes(3))
  let calls = 0
  Object.defineProperty(Array.prototype, '1', { configurable: true, get() {
    calls++
    gap[2] = 8
    return 6
  } })
  try {
    const inherited = gap.indexOf(6)
    const following = gap.indexOf(8)
    hits.push(inherited, following, calls)
  } finally { Reflect.deleteProperty(Array.prototype, '1') }
  return hits.join(',')
}
