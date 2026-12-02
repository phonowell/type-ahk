export let trace = 'state'

export function mark(label: string): void {
  trace += '/' + label
}
