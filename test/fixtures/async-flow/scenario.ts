export function asyncFlow(): Promise<string> {
  let trace = ''
  async function job(start: string, end: string): Promise<string> {
    trace += start
    const value = await Promise.resolve(end)
    trace += value
    return trace
  }
  async function reject(): Promise<string> {
    return await Promise.reject('error')
  }
  async function run(): Promise<string> {
    const first = job('a', 'c')
    const second = job('b', 'd')
    trace += 'X'
    await first
    await second
    const recovered = await reject().catch((error: unknown) => error as string)
    let value = ''
    value = await Promise.resolve(recovered + '!')
    return trace + '/' + value
  }
  return run()
}
