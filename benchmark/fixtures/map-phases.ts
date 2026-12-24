import { BenchAssert, BenchNow, BenchReport, BenchSeed } from './clock.ahk'

const seed = BenchSeed()
const count = seed > 100 ? 509 : 2048
const keys: (string | number)[] = []
const missing: (string | number)[] = []
for (let i = 0; i < count; i++) {
  // Measured strides are odd. The validation stride is coprime to 509.
  const n = (i * (2 * seed + 1) + seed) % count
  if (i % 3 === 0) {
    keys.push(String(n))
    missing.push(String(n + count))
  } else {
    const key = i % 3 === 1 ? n : n + 0.25
    keys.push(key)
    missing.push(key + count)
  }
}

const map = new Map<string | number, number>()
let start = BenchNow()
for (let i = 0; i < count; i++) map.set(keys[i]!, i)
const insert = BenchNow() - start
BenchAssert(map.size === count)
for (let i = 0; i < count; i++) BenchAssert(map.get(keys[i]!) === i)

start = BenchNow()
for (let i = 0; i < count; i++) map.set(keys[i]!, seed + i)
const update = BenchNow() - start
BenchAssert(map.size === count)

let sum = 0
start = BenchNow()
for (let i = 0; i < count; i++) sum += map.get(keys[i]!)!
const hit = BenchNow() - start
BenchAssert(sum === count * seed + count * (count - 1) / 2)

let misses = 0
start = BenchNow()
for (let i = 0; i < count; i++) {
  if (map.get(missing[i]!) === undefined) misses++
}
const miss = BenchNow() - start
BenchAssert(misses === count)

start = BenchNow()
for (let i = 0; i < count; i += 2) map.delete(keys[i]!)
const remove = BenchNow() - start
BenchAssert(map.size === Math.floor(count / 2))
for (let i = 0; i < count; i++) BenchAssert(map.get(keys[i]!) === (i % 2 === 0 ? undefined : seed + i))

BenchReport('insert-ms', insert)
BenchReport('update-ms', update)
BenchReport('hit-ms', hit)
BenchReport('miss-ms', miss)
BenchReport('delete-ms', remove)

// A bounded cache keeps the same live size while entries turn over.
const capacity = seed > 100 ? 47 : 128
const rounds = capacity * 32 + seed
const cache = new Map<number, number>()
for (let i = 0; i < capacity; i++) cache.set(i, i)
start = BenchNow()
for (let i = 0; i < rounds; i++) {
  cache.delete(i)
  cache.set(i + capacity, i + capacity)
}
const churn = BenchNow() - start
BenchAssert(cache.size === capacity)
for (let i = rounds; i < rounds + capacity; i++) BenchAssert(cache.get(i) === i)

let visited = 0
let checksum = 0
start = BenchNow()
for (let pass = 0; pass < 32; pass++) {
  cache.forEach((value, key) => {
    checksum += key + value
    visited++
  })
}
const scan = BenchNow() - start
BenchAssert(visited === capacity * 32)
BenchAssert(checksum === visited * (2 * rounds + capacity - 1))
BenchReport('churn-ms', churn)
BenchReport('scan-ms', scan)
