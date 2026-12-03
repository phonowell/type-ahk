import { FileAppend } from 'type-ahk/ahk'

function ignoreMethod(value: unknown, context: ClassMethodDecoratorContext): void {}

function* suspendedDecorator(): Generator<string, number, typeof ignoreMethod> {
  let readSecret: (instance: Local) => number = () => -1
  function capture(read: (instance: Local) => number): typeof ignoreMethod {
    readSecret = read
    return ignoreMethod
  }

  class Local {
    #secret = 7

    @capture((instance: Local) => instance.#secret)
    @(yield 'pause decorator')
    method(): void {}
  }
  return readSecret(new Local())
}

const iterator = suspendedDecorator()
FileAppend(iterator.next().value + '/' + iterator.next(ignoreMethod).value, '*')
