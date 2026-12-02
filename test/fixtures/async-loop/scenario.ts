export async function asyncLoops(): Promise<string> {
  let trace = ''
  let hops = 0
  function note(text: string): void {
    trace += text
  }

  async function loop(): Promise<string> {
    outer: for (
      let i = await Promise.resolve(0);
      await Promise.resolve(i < 3);
      await Promise.resolve(i++)
    ) {
      for (let j = 0; j < 3; j++) {
        const marker = `${i}${j}`
        await Promise.resolve()
        if (j === 1 && i === 0) continue outer
        if (j === 1 && i === 1) break outer
        note(marker)
      }
    }
    let index = 0
    do {
      index++
      if (index === 1) continue
      const saved = index
      await Promise.resolve()
      note(`d${saved}`)
    } while (await Promise.resolve(index < 3))
    while (hops < 20_000) {
      hops++
      if (hops < 20_000) continue
      await Promise.resolve()
      note('w')
    }
    return trace + '/' + hops
  }

  async function reject(): Promise<string> {
    for (;;) {
      await Promise.reject('loop rejection')
    }
  }

  const finished = await loop()
  const failure = await reject().catch((error: unknown) => error as string)
  return finished + '/' + failure
}
