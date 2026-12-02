import { ExitApp, FileAppend, SetTimer } from "type-ahk/ahk"

function schedule(delay: number, callback: () => void) {
  SetTimer(callback, delay)
}

let hits = 0
function register() {
  SetTimer(() => {
    hits = hits + 1
  }, -20)
}
register()
register()
function finish() {
  if (hits !== 2) {
    ExitApp(1)
  }
  FileAppend("callback identity ok\n", "*")
  ExitApp(0)
}
schedule(-250, finish)
