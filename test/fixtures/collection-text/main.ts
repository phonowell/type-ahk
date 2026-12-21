import { FileAppend } from 'type-ahk/ahk'
import { collectionText } from './scenario.js'

FileAppend(collectionText(), '*', 'UTF-8-RAW')

// Stop at the second read so the boundary check never builds a huge result.
const large: number[] = []
large.length = 16777217
const marker = new Error('second read')
function stop(): never { throw marker }
Object.defineProperty(large, '1', { get: stop })
Object.defineProperty(large, '16777215', { get: stop })
function checkCopy(copy: () => number[]): void {
  try { copy() } catch (error) {
    if (error === marker) return
    throw error
  }
  throw new Error('copy skipped the getter')
}
checkCopy(() => large.toReversed())
checkCopy(() => large.toSpliced(0, 0))
checkCopy(() => large.with(0, 1))
