import { FileAppend } from "type-ahk/ahk"
import { left as fromLeft } from "./left.js"
import { right } from "./right.js"
FileAppend(fromLeft("left") + "\n" + right + "\n", "*")
