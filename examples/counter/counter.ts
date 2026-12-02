export function createCounter(start: number) {
  let value = start

  function next() {
    value = value + 1
    return value
  }

  return next
}
