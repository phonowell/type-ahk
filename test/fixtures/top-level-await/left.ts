import { mark } from './state.ts'

mark('left-start')
export let value = await Promise.resolve(prefix())
mark('left-ready')

function prefix(): string {
  return mark('prefix')
}

export function update(): void {
  value += '!'
}

export class Example {
  static label = mark('class')
}
