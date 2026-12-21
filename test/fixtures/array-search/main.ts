import { FileAppend } from 'type-ahk/ahk'
import { arraySearch } from './scenario.ts'

FileAppend(arraySearch(), '*', 'UTF-8-RAW')

const embedded = ['A', 'A\0B', 'a\0C', 'A\0C']
if (embedded.indexOf('A\0C') !== 3 || embedded.includes('A\0D')) throw Error('string search')

function collectRanges() {
  const output: number[] = []
  const batches: number[] = []
  const end = 11
  for (let cursor = 0, item = 1; item <= end; item++) {
    output[cursor++] = item
    if (cursor === 4) {
      batches.push(output[3]!)
      output.length = cursor = 0
    }
  }
  return batches.join(',') + '/' + output.join(',')
}
if (collectRanges() !== '4,8/9,10,11') throw Error('range boundaries')
