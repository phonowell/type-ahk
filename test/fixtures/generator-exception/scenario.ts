export function generatorExceptions(): string {
  let trace = ''

  function* protectedStep(): Generator<string, string, string> {
    trace += 'start'
    try {
      try {
        yield 'ready'
      } catch (error) {
        yield 'caught:' + (error as string)
        return 'handled'
      } finally {
        trace += 'inner'
        yield 'cleanup'
      }
    } finally {
      trace += 'outer'
    }
    return 'normal'
  }

  function* wrap(): Generator<string, string, string> {
    try {
      const value = yield* protectedStep()
      return 'wrapped:' + value
    } finally {
      trace += 'wrap'
    }
  }

  function* array(): Generator<string, string, string> {
    try {
      yield* ['item']
    } catch (error) {
      return typeof error
    } finally {
      trace += 'array'
    }
    return 'array done'
  }

  function* exhausted(): Generator<string, string, undefined> {
    try {
      yield 'one'
    } finally {
      trace += 'closed'
    }
    return 'end'
  }

  const started = protectedStep().return('early').value
  let unstartedThrow = ''
  try {
    protectedStep().throw('before')
  } catch (error) {
    unstartedThrow = error as string
  }
  const caught = wrap()
  const throwing = caught.next().value + '/' + caught.throw('injected').value + '/' +
    caught.next().value + '/' + caught.next().value

  const returning = wrap()
  const returned = returning.next().value + '/' + returning.return('finish').value + '/' + returning.next().value
  const interrupted = protectedStep()
  interrupted.next()
  interrupted.return('old')
  const replacement = interrupted.return('new')

  const delegated = array()
  const result = delegated.next().value + '/' + delegated.throw('array throw').value
  const closingArray = array()
  closingArray.next()
  const arrayReturn = closingArray.return('array return').value
  let seen = ''
  for (const value of exhausted()) {
    seen += value
    break
  }
  return started + '/' + unstartedThrow + '/' + throwing + '/' + returned + '/' + replacement.value +
    '/' + result + '/' + arrayReturn + '/' + seen + '/' + trace
}
