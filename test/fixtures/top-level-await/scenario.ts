import { Example, update, value } from './relay.ts'
import right from './right.ts'
import { mark, order } from './state.ts'

const before = value
update()
mark('entry')
export const result = order + '/' + before + '/' + value + '/' + right + '/' + Example.label
