import { seed } from './async-left.ts'
import { mark } from './state.ts'

mark('b')
export const second = await Promise.resolve(seed())
mark('B')
