import { state } from './state.ts'

state.trace += 'plugin/'
const nested = './nested.ts'
const pending: Promise<{ message: string }> = import(nested)
export const message = (await pending).message
