export function iteration(): string {
  let trace = ''
  let point = ''
  for (point of 'a😀中') {
    trace += '[' + point + ']'
  }
  const list = ['A', , 'C', 'D']
  let index = ''
  for (index in list) {
    trace += index
    if (index === '0') delete list[2]
  }
  return trace + '/' + point + '/' + index
}
