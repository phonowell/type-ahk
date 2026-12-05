export function failAtRuntime(): number {
  const items = [1, 2]
  return (items.length = -1)
}
