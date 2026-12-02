import { Hotkey, MsgBox } from 'type-ahk/ahk'
import { createCounter } from './counter.js'

function registerCounter() {
  const next = createCounter(0)

  Hotkey('^!F11', () => {
    if (next() === 1) {
      MsgBox('The counter started.')
    } else {
      MsgBox('The same counter is still active.')
    }
  })
}

registerCounter()
