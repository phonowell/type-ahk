function preset(specifier: string): Promise<{ name: string }> { return import(specifier) }

export async function fixedPathAliases(): Promise<string> {
  const one = await preset('#preset/one')
  const two = await preset('#preset/two')
  const specific = await preset('#preset/specific/three')
  const exact = await preset('#preset/exact')
  const custom = await preset('#preset/mixed/custom')
  const fallback = await preset('#preset/mixed/unknown')
  let rejections = 0
  for (const key of ['#missing/four', '#preset/blocked/one', '#preset/unavailable', '#preset/mixed/unbundled']) {
    try { await preset(key) } catch { rejections += 1 }
  }
  return `${one.name}/${one === two}/${specific.name}/${exact.name}/${custom.name}/${fallback === one}/${rejections}`
}
