type Item = string | undefined
type Log = (message: string) => string

const moduleItems: [string, Item] = ['module ready', undefined]
const [moduleHead, moduleTail = await Promise.resolve('module fallback')] = moduleItems

function source<T>(label: string, values: T[], log: Log, closeFails = false): Iterable<T> {
  return {
    [Symbol.iterator](): Iterator<T, undefined, undefined> {
      log(label + ' open')
      let index = 0
      return {
        next(): IteratorResult<T, undefined> {
          log(label + ' next ' + index)
          if (index >= values.length) return { done: true, value: undefined }
          return { done: false, value: values[index++] }
        },
        return(): IteratorResult<T, undefined> {
          log(label + ' close')
          if (closeFails) throw label + ' close error'
          return { done: true, value: undefined }
        },
      }
    },
  }
}

export async function suspendedDestructuring(): Promise<string> {
  let messages = ''
  function log(message: string): string {
    if (messages !== '') messages += '/'
    messages += message
    return message
  }
  async function delayed(message: string): Promise<string> {
    log(message + ' start')
    await Promise.resolve(undefined)
    return log(message + ' finish')
  }
  log(moduleHead)
  log(moduleTail)

  const item: Item = undefined
  const binding = source<Item>('binding', [item, 'present', 'unread'], log)
  const [head = await delayed('default'), second = await delayed('unused')] = binding
  log(head + '/' + second)
  const slot: { cell: Item } = { cell: item }
  function receiver(): { cell: Item } { log('receiver'); return slot }
  async function key(): Promise<'cell'> {
    await delayed('key')
    return 'cell'
  }
  const assignment = source<Item>('assignment', [item, 'unread'], log)
  const returned = ([receiver()[await key()] = await delayed('assigned')] = assignment)
  log(returned === assignment ? slot.cell! : 'different source')
  const { [await key()]: field = await delayed('unused field') } = slot
  log(field)

  for (const [element = await delayed('loop default')] of [source<Item>('loop', [item, 'unread'], log)]) {
    log(element)
  }

  try {
    const [first = await Promise.reject('rejection')] = source<Item>('reject', [item], log, true)
    log(first!)
  } catch (error) {
    log(error as string)
  }

  function* nested(closeFails = false): Generator<string, string, string> {
    const inner = source<Item>('inner', [item, 'unread'], log, closeFails)
    const outer = source<Iterable<Item>>('outer', [inner, inner], log)
    const [[value = yield 'paused']] = outer
    return log(value)
  }
  const resumed = nested()
  log(resumed.next().value)
  log(resumed.next('sent').value)
  const returnedEarly = nested()
  log(returnedEarly.next().value)
  log(returnedEarly.return('returned').value)
  const thrownInto = nested(true)
  log(thrownInto.next().value)
  try { thrownInto.throw('thrown') } catch (error) { log(error as string) }
  const closeThrows = nested(true)
  log(closeThrows.next().value)
  try { closeThrows.return('discarded') } catch (error) { log(error as string) }
  return messages
}
