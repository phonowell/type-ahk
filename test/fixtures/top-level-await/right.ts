import { mark } from './state.ts'

mark('right-start')
await Promise.resolve()
mark('right-middle')
await Promise.resolve()
export default await Promise.resolve(mark('right-ready'))
