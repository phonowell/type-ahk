export function exercise(): string {
  const items = [1, 2, 3]
  const alias = items
  const nested = [alias]
  const history: string[] = []
  alias[0] = 9
  const newLength = items.push(4)
  let counter = 0
  const mapped = items.map((value, index, original) => {
    counter = counter + 1
    if (index === 0) {
      original[1] = 7
      original.push(8)
    }
    if (index === 1) {
      return value * 2
    }
    return value + index
  })
  const order = mapped.filter((value) => value < 10)
  order.forEach(record)

  function record(value: number, index: number): void {
    if (index === 0 && value === 9) {
      history.push('first')
    }
    if (index === 1 && value === 5) {
      history.push('second')
    }
    if (index === 2 && value === 7) {
      history.push('third')
    }
  }

  if (nested[0][0] === 9 && newLength === 4 && items.length === 5 &&
      mapped.length === 4 && mapped[1] === 14 && counter === 4 && history.length === 3) {
    return history[0] + ' ' + history[1] + ' ' + history[2]
  }
  return 'collection mismatch'
}

export function exerciseRecords(): string {
  const title = 'notes'
  const layout = { title, Title: 'Notes', slots: [{ app: 'editor', 'screen region': 'left' }] }
  const alias = layout
  const slot = alias.slots[0]
  alias.Title = 'Workspace'
  slot['screen region'] = 'right'
  slot.app = 'terminal'
  return layout.title + '/' + layout.Title + '/' + layout.slots[0].app + '/' + layout.slots[0]['screen region']
}

export function exerciseLoops(): string {
  const values = ['skip', 'first', 'append', 'last']
  let selected = `begin`
  for (let value of values) {
    if (value === 'skip') {
      continue
    }
    if (value === 'append') {
      values.push('new')
      continue
    }
    let count = 0
    while (count < 3) {
      count = count + 1
      if (count === 1) {
        continue
      }
      value = `[${value}]`
      break
    }
    selected = `${selected} ${value}`
    if (value === '[new]') {
      return `${selected}\t"quoted"\n`
    }
  }
  return 'loop mismatch'
}
