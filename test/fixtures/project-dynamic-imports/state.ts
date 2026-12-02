export let trace = ''
export function record(message: string): void { trace += message + '/' }
