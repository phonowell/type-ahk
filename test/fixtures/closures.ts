import { ExitApp, FileAppend } from "type-ahk/ahk"

function makeCounter(start: number) {
  let count = start
  function increment() {
    count = count + 1
    return count
  }
  return increment
}

let count = 10
const Count = 20
function bump() {
  count = count + 1
}
const first = makeCounter(count)
const second = makeCounter(Count)
bump()
if (count !== 11 || Count !== 20 || first() !== 11 || first() !== 12 || second() !== 21) {
  ExitApp(1)
}
if (true) {
  const count = "shadow"
  FileAppend(count + "\n", "*")
}
if (count !== 11) {
  ExitApp(2)
}
FileAppend("closures ok\n", "*")
