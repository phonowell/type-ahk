import { second } from './async-right.ts'
import { mark } from './state.ts'

mark('a')
export const first = await Promise.resolve(second + '!')
mark('A')

export function seed(): string {
  return 'seed'
}
