export let trace = ''

export function mark(step: string): void {
  trace += step
}
