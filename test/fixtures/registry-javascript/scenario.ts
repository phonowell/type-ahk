import { sha256 } from '@noble/hashes/sha2.js'
import escapeStringRegexp from 'escape-string-regexp'

export function hashAndEscape(): string {
  const data = new Uint8Array([0, 97, 98, 99, 255]).subarray(1, 4)
  const digest = sha256(data)
  const probe = [digest[0], digest[1], digest[2], digest[31]].join(':')
  return [probe, digest instanceof Uint8Array, digest.length, data[0], escapeStringRegexp('a+b.[中]-')].join('/')
}
