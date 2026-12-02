import * as state from './relay.ts'
import right from './right.ts'
import { mark, order } from './state.ts'

const identity = state
const before = identity.value
identity.update()
mark('entry')
export const result = order + '/' + before + '/' + identity.value + '/' + right + '/' + identity.Example.label
