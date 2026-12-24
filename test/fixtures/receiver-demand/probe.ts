import { FileAppend } from 'type-ahk/ahk'

const set = new Set<number>([1])
const weak = new WeakMap<object, number>()
const obj = { get value() { return 7 } }
weak.set(obj, obj.value)
function read(key: string) { return Reflect.get(set, key) }
const view = new Uint8Array([2, 3]).slice(1)
if (read('size') === 1 && typeof read('clear') === 'function' &&
    weak.get(obj) === 7 && weak.delete(obj) && view[0] === 3)
  FileAppend('ok', '*', 'UTF-8-RAW')
