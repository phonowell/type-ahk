import { FileAppend as write } from "type-ahk/ahk"
write("shared initialized\n", "*")
export type Label = string
export const prefix = "loaded "
export default function format(label: Label) {
  return prefix + label
}
