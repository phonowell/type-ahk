import { ExitApp, FileAppend } from "type-ahk/ahk"
function unexpected() {
  ExitApp(1)
  return true
}
const a: string = "01"
const b: string = "1"
const text: string = "中文 \"hi\" ` 😀\tÅ ; semicolon\r\n"
if ((a === b) || (1 + 2 * 3 !== 7) || (9007199254740992 + 1 !== 9007199254740992)) {
  ExitApp(1)
}
if (!(+2 >= -2) || (false && unexpected()) || !(true || unexpected())) {
  ExitApp(2)
}
FileAppend(text + "expressions ok\n", "*", "UTF-8-RAW")
