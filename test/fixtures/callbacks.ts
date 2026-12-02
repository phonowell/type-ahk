import { ExitApp, FileAppend, Hotkey, SetTimer } from "type-ahk/ahk"

function register(message: string) {
  Hotkey("^!F11", (key) => FileAppend(key, "*"))
  Hotkey("^!F11", "Off")
  Hotkey("^!F12", () => FileAppend(message, "*"))
  Hotkey("^!F12", "Off")
  SetTimer(() => {
    FileAppend(message + "\n", "*")
    ExitApp(0)
  }, -20)
}
register("callbacks ok")
