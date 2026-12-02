import { prefix } from './left.ts'
import { mark } from './state.ts'

export const suffix = ':' + prefix()
export { value } from './left.ts'
mark('R')
