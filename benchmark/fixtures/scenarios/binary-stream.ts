import { A_ScriptDir, NumGet } from 'type-ahk/ahk'
import { ScenarioFinish } from './host.ahk'
import { ScenarioOpenBinary, ScenarioReadBinary, ScenarioCloseBinary } from './native.ahk'

let count = 0
let sum = 0
let high = 0
ScenarioOpenBinary(A_ScriptDir + '\\sample\\stream.bin')
try {
  let block = ScenarioReadBinary(4096)
  while (block.Size > 0) {
    for (let index = 0; index < block.Size; index++) {
      const byte = NumGet(block, index, 'UChar')
      sum += byte
      if (byte >= 128) high++
    }
    count += block.Size
    block = ScenarioReadBinary(4096)
  }
} finally {
  ScenarioCloseBinary()
}
ScenarioFinish(count + ',' + sum + ',' + high)
