import { suffix } from './right.ts'
import { mark } from './state.ts'

export var hoisted: string | undefined
export let value = 'left' + suffix
hoisted = 'assigned'
mark('L')

export function prefix(): string {
  return hoisted ?? 'hoisted'
}

export function update(): void {
  value += '!'
}
