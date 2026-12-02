export let order = 'shared'

export function mark(label: string): string {
  order += '/' + label
  return label
}
