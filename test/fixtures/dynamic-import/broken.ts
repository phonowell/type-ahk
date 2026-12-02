import { mark } from './state.ts'

mark('broken')
await Promise.reject('bad import')
