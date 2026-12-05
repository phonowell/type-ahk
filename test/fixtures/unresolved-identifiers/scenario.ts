// @ts-nocheck

export function unresolvedIdentifiers(): string {
  const results: string[] = [typeof missingValue]
  let effects = 0
  const effect = () => ++effects
  const probes = [
    () => missingValue,
    () => missingFunction(effect()),
    () => new MissingConstructor(effect()),
    () => missingAssignment = effect(),
    () => missingUpdate++,
    () => ({ missingProperty }),
  ]
  for (const probe of probes) {
    try {
      probe()
    } catch (error) {
      results.push(String(error instanceof ReferenceError) + ':' + effects)
    }
  }
  return results.join('|')
}
