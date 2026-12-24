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
  const numbers = new Array<number>(5)
  numbers[2] = 4
  Object.defineProperty(numbers, '0', { get() {
    numbers[1] = 3
    delete numbers[2]
    return 2
  } })
  const scaled = numbers.map(value => value * 3)
  const total = scaled.filter(value => value > 6).reduce((sum, value) => sum + value, 1)
  const gap = [1, 2, 3, 4, 5]
  delete gap[2]
  const clone = gap.slice()
  const section = gap.slice(1, 4)
  clone[1] = 77
  const partial = gap.map(x => x * 2)
  const retained = gap.filter(x => x % 2 === 1)
  const folded = gap.reduce((sum, x) => sum + x, 7)
  const transformed = () => gap.map(x => x * x).filter(x => x > 3).map(x => x - 2)
    .reduce((s, x) => s - x, 19)
  const ordinary = transformed()
  const missing = gap[2] === undefined
  let inherited = 0
  Object.defineProperty(Array.prototype, '2', { value: 9, configurable: true, writable: true })
  try {
    inherited = transformed() + gap[2]! + gap.slice()[2]! + gap.reduce((sum, x) => sum + x, 7)
  } finally {
    Reflect.deleteProperty(Array.prototype, '2')
  }
  return `${ordinary}/${missing}/${clone.join(",")}/${section.join(",")}/${2 in clone}/${1 in section}/${inherited}/${partial.join(',')}/${retained.join(',')}/${folded}/${total}/${2 in scaled}/${source.length}/${0 in source}/${1 in source}/${2 in source}/${1 in copy}/${6 in copy}/${0 in mapped}/${mapped[2]}/${visits}/${selected[0]}/${iterated}/${collectionMethods()}/${sharedBuffers()}/${largeSparseArray()}/${pipelineChecks()}/${liveMapChecks()}`
}

function sharedBuffers(): string {
  const original = new SharedArrayBuffer(12.9)
  const middle = original.slice(2, -2)
  const copy = original.slice()
  const empty = original.slice(Infinity)
  let range = false
  try { new SharedArrayBuffer(-1) } catch (error) { range = error instanceof RangeError }
  const Species = SharedArrayBuffer[Symbol.species]
  const other: SharedArrayBuffer = new Species(2)
  return `${original.byteLength}|${middle.byteLength}|${copy.byteLength}|${copy === original}|${empty.byteLength}|` +
    `${original[Symbol.toStringTag]}|${other.byteLength}|${other instanceof SharedArrayBuffer}|${range}`
}

function collectionMethods(): string {
  const holes = new Array<number>(2)
  const iterator = holes.entries()
  const first = iterator.next().value
  holes['length']++
  holes[2] = 5
  iterator.next()
  const third = iterator.next().value
  const keys = Array.from(holes.keys())
  const dense = Array.from(holes[Symbol.iterator](), (item, index) => item ?? index)
  const arrayLike = Array.from({ 0: 'x', length: 2 })
  let visits = ''
  holes.find((item, index) => {
    visits += `${index}`
    return item
  })
  const filtered = Array(0, 5).filter((value) => value)
  const merged = holes.concat([6])
  const filled = [0, 2]
  ++filled.length
  filled.length = 1
  const record = { b: 2, 4: 4, a: 1, [Symbol('ignore')]: 9 }
  const values = Object.values(record)
  const entries = Object.entries(record)
  const sparseKeys = Object.keys(holes)
  let invalid = false
  try { holes.length = 1.5 } catch { invalid = true }
  return `${first?.[0]},${third?.[1]},${keys[2]},${dense[1]},${arrayLike[0]},${arrayLike[1]},${visits},${filtered[0]},${0 in merged},${merged[3]},${filled.length},${values[0]},${entries[1]?.[0]},${sparseKeys[0]},${invalid && Array.isArray(holes)},${dynamicIteration()},${liveArrayIteration()}`
}

function dynamicIteration(): string {
  let source = ['first', , 'last', 'excluded']
  const sliced = source.slice((source = ['replacement'], -3), -1)
  const input: any = sliced
  const copied = [...input]
  let visited = ''
  for (const value of input) visited += value ?? '-'
  const selected = input.find((item: string | undefined) => item !== undefined)
  const dynamicSlice = input.slice(1)
  const text: any = 'z😀'
  let errors = 0
  try { for (const item of (0 as any)) visited += item } catch (error) {
    if (error instanceof TypeError) errors++
  }
  const popHole = [, 'end', ,]
  const empty = popHole.pop()
  const last = popHole.pop()
  return `${visited}|${0 in sliced}|${0 in copied}|${selected}|${dynamicSlice[0]}|${[...text].length}|${errors}|${empty}|${last}|${popHole.length}|${0 in popHole}`
}

function liveArrayIteration(): string {
  let input: Array<number | undefined> = [1, 2, 3]
  const original = input
  let trace = ''
  outer: for (const item of input) {
    for (const marker of ['+']) trace += marker
    trace += item === undefined ? '_' : String(item)
    if (item === 1) {
      input = [9]
      delete original[1]
      original.push(4, 5)
      continue outer
    }
    if (item === 4) original.length = 4
  }
  const holes = new Array<number>(2)
  for (const value of holes) trace += value === undefined ? 'h' : '?'
  return trace
}

function largeSparseArray(): string {
  const values = new Array<number>(4294967295)
  values[4294967294] = 7
  values[4294967295] = 8
  Object.defineProperty(values, '4294967293', { value: 6, enumerable: true, configurable: true })
  const before = [values.length, values.indexOf(7, -2), values.lastIndexOf(6), Object.keys(values).join(',')].join('/')
  values.length = 2
  return before + '/' + (4294967294 in values) + '/' + values[4294967295]
}

function pipelineChecks(): string {
  function run(xs: number[]) {
    return xs.map(x => x * 2).filter(x => x % 4 === 0).reduce((s, x) => s * 3 - x, 7)
  }
  const holes = new Array<number>(4)
  holes[0] = 2
  holes[3] = 4
  const custom = [4, 2]
  let calls = 0
  Object.defineProperty(custom, 'constructor', { get() { calls++; return Array } })
  return [run([]), run([4, 2, 3]), run(holes), run(custom), calls].join('/')
}

function liveMapChecks(): string {
  const source = [5, 6, 7, 8, 9, 10]
  const alias = source
  const descriptor = { get() { return 17 }, configurable: true }
  const mapped = source.map((value, position, input) => {
    if (position === 0) {
      delete alias[1]
      Object.defineProperty(input, '2', descriptor)
      input.push(23)
    }
    if (position === 3) input.length = 4
    return value * 2 + position
  })
  const rewritten = [1, 2, 3].map((x, i, original) => {
    if (i === 0) original[2] = 9
    x += i
    return x * 3
  })
  const appended = [2, 4, 6, 8]
  const tail = appended.map((v, i, a) => {
    if (i === 0) {
      delete a[1]
      a[2] = 19
      a.push(101)
    }
    return v + 7
  })
  const truncated = [1, 2, 3, 4].map((v, i, a) => {
    if (i === 1) a.length = 1
    return v * 3
  })
  const readOnce = [2, 4, 6].map((v, i, a) => {
    if (i === 0) Object.defineProperty(a, '1', descriptor)
    return v - 1
  })
  const hole = [1, 2, 3]
  delete hole[1]
  const installed = hole.map((v, i) => {
    if (i === 0) Object.defineProperty(Array.prototype, '1', { value: 11, configurable: true, writable: true })
    return v + 1
  })
  Reflect.deleteProperty(Array.prototype, '1')
  return [tail.join(','), appended.length, truncated.join(','), readOnce.join(','), installed.join(','), mapped.join(','), source.length, mapped.length, rewritten.join(',')].join('/')
}
