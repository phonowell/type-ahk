export function controlFlow(): string {
  let trace = ''
  for (let i = 0, j = 3; i < 5; i++, j--) {
    if (i === 1) continue
    if (i === 4) break
    trace += j === 3 ? 'a' : j === 0 ? 'c' : 'b'
  }

  let n = 0
  do {
    if (++n < 2) continue
    trace += 'd'
  } while (n < 3)
  for (;;) {
    trace += 'e'
    break
  }
  const previous = n--
  const updated = ++n
  const assigned = (n = 8)
  n += (n = 2)
  if (previous === 3 && updated === 3 && assigned === 8 && n === 10) trace += 'f'
  n *= 3
  n -= 2
  n /= 4
  n %= 3
  n **= 2
  if (n === 1 && -7 % 3 === -1 && 7 / 2 === 3.5) trace += 'g'
  const selected = n > 0 ? (trace += 'h', 'i') : (trace += 'wrong', 'wrong')
  return trace + selected
}
