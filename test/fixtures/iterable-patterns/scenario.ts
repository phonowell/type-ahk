type Item = string | undefined
let moduleValue: Item = 'before'

export function iterablePatterns(): string {
  let trace = ''
  function log(text: string): string {
    trace += text + '/'
    return text
  }
  function source(label: string, failAt = 0, closeError = false): Iterable<Item> {
    return {
      [Symbol.iterator](): Iterator<Item, undefined, undefined> {
        log(label + 'open')
        let step = 0
        return {
          next(): IteratorResult<Item, undefined> {
            const index = ++step
            log(label + 'next' + index)
            if (index > 3) return {
              done: true,
              get value(): undefined { throw 'finished value' },
            }
            return {
              done: false,
              get value(): Item {
                log(label + 'value' + index)
                if (index === failAt) throw 'read error'
                return index === 1 ? undefined : label + index
              },
            }
          },
          return(): IteratorResult<Item, undefined> {
            log(label + 'close')
            if (closeError) throw 'close error'
            return { done: true, value: undefined }
          },
        }
      },
    }
  }
  const [head = log('default'), , ...tail] = source('a', 2)
  log(head + tail[0]!)
  const [, ,] = source('b', 2)
  const [] = source('c', 1)
  const slot: { cell: Item } = {
    set cell(value: Item) { log('set' + value) },
  }
  function receiver(): { cell: Item } {
    log('receiver')
    return slot
  }
  function key(): 'cell' {
    log('key')
    return 'cell'
  }
  const input = source('d')
  const returned = ([receiver()[key()] = log('assigned')] = input)
  log(returned === input ? 'same' : 'different')
  let local: Item = 'before'
  ;[local = log('local')] = source('e')
  log(local!)
  function fail(): string { throw 'default error' }
  try {
    const [problem = fail()] = source('f', 0, true)
    log(problem)
  } catch (error) {
    log(error as string)
  }
  try {
    const [problem] = source('g', 1)
    log(problem!)
  } catch (error) {
    log(error as string)
  }
  try {
    const [] = source('h', 0, true)
  } catch (error) {
    log(error as string)
  }
  const rejectingSlot: { cell: Item } = {
    set cell(value: Item) {
      log('reject' + value)
      throw 'setter error'
    },
  }
  try {
    ;[rejectingSlot.cell] = source('i', 0, true)
  } catch (error) {
    log(error as string)
  }
  function* outer(): Generator<Iterable<Item>, undefined, undefined> {
    try {
      yield source('j')
    } finally {
      log('outer close')
    }
  }
  function parameter([[item = log('parameter')]]: Iterable<Iterable<Item>>): string { return item }
  log(parameter(outer()))
  const [emoji, ascii] = '😀a'
  log(emoji! + ascii!)
  for (const [item = log('loop')] of [source('k')]) log(item)
  for ([local = log('loop assignment')] of [source('n')]) log(local!)
  var [hoisted = log('var')] = source('l')
  ;[moduleValue = hoisted] = source('m')
  log(moduleValue!)
  return trace
}
