import { offset } from './shared.ts'
import { mark } from './state.ts'

mark('plugin-start')
export let count = offset + await Promise.resolve(1)
mark('plugin-finish')

export function increment(): void {
  count++
}
