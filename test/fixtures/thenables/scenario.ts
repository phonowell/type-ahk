let trace = ''

function log(value: string): void { trace += value + '/' }

type AcceptText = (value: string) => void
type Decline = (reason: string) => void

class TextThenable {
  label: string
  constructor(label: string) { this.label = label }

  then(resolve: AcceptText): void {
    log(this.label + '-invoke')
    resolve(this.label)
  }
}

class DerivedThenable extends TextThenable {}

class GetterThenable {
  get then(): (resolve: AcceptText) => void {
    log('class-get')
    return (resolve: AcceptText): void => {
      log('class-invoke')
      resolve('class')
    }
  }
}

export async function thenables(): Promise<string> {
  trace = ''
  const record = {
    get then(): (resolve: (value: TextThenable) => void, reject: Decline) => void {
      log('record-get')
      return (resolve: (value: TextThenable) => void, reject: Decline): void => {
        log('record-invoke')
        resolve(new DerivedThenable('nested'))
        reject('ignored reject')
        throw 'ignored throw'
      }
    },
  }
  const pending = Promise.resolve(record)
  log('after-resolve')
  log(await pending)
  log(await new GetterThenable())

  const method = {
    label: 'record-method',
    then(resolve: AcceptText): void { resolve(this.label) },
  }
  async function returned(): Promise<string> { return method }
  log(await returned())
  const chained = Promise.resolve('seed').then<TextThenable>((value) => new TextThenable(value))
  log(await chained)

  const broken = { get then(): (resolve: AcceptText) => void { throw 'getter error' } }
  try {
    log(await broken)
  } catch (error) {
    log(error as string)
  }
  const rejecting = {
    then(resolve: AcceptText, reject: Decline): void {
      reject('first reject')
      resolve('ignored resolve')
    },
  }
  try {
    log(await rejecting)
  } catch (error) {
    log(error as string)
  }
  const throwing = {
    then(_resolve: AcceptText): void { throw 'then error' },
  }
  try {
    log(await throwing)
  } catch (error) {
    log(error as string)
  }
  const nonCallable = { then: { text: 'plain' } }
  log(await Promise.resolve(nonCallable) === nonCallable ? nonCallable.then.text : 'changed')

  const self = Promise.resolve('start').then((): Promise<string> => self)
  try {
    log(await self)
  } catch {
    log('self resolution rejected')
  }
  return trace
}
