let trace = ''
function log(label: string): void { trace += label + '/' }

class Item {
  label: string
  constructor(label: string) { this.label = label }
  get done(): false {
    log(this.label + ' done')
    return false
  }
  get value(): string {
    log(this.label + ' value')
    if (this.label === 'throw') throw 'result error'
    return this.label
  }
}
class InheritedItem extends Item {}
class End {
  done: true = true
  get value(): string {
    log('end value')
    return 'end'
  }
}

export async function iteratorResults(): Promise<string> {
  trace = ''
  function source(label: string): Iterable<string> {
    return {
      [Symbol.iterator](): Iterator<string, string, undefined> {
        let finished = false
        return {
          next(): IteratorResult<string, string> {
            if (finished) return new End()
            finished = true
            return new InheritedItem(label)
          },
          return(): IteratorResult<string, string> {
            if (label !== 'throw') log(label + ' close')
            return new End()
          },
        }
      },
    }
  }
  const spread = [...source('spread')]
  log(spread[0]!)
  const [,] = source('skip')
  for (const item of source('loop')) {
    log(item)
    break
  }
  for await (const item of source('adapted')) log(item)
  try {
    for await (const item of source('throw')) log(item)
  } catch (error) {
    log(error as string)
  }
  const asynchronous = {
    [Symbol.asyncIterator](): AsyncIterator<string, string, undefined> {
      let finished = false
      return {
        async next(): Promise<IteratorResult<string, string>> {
          await Promise.resolve()
          if (finished) return new End()
          finished = true
          return new Item('async')
        },
      }
    },
  }
  for await (const item of asynchronous) log(item)
  return trace
}
