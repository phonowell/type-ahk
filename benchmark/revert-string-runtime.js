import assert from 'node:assert/strict'
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const destination = process.argv[2]
assert.ok(destination)
mkdirSync(destination, { recursive: true })
for (const part of ['dist', 'types', 'package.json']) {
  cpSync(part, join(destination, part), { recursive: true })
}

const runtimePath = join(destination, 'dist/backend/string-runtime.js')
const runtime = readFileSync(runtimePath, 'utf8')
const start = runtime.indexOf('            width := StrLen(needle)', runtime.indexOf('        if method == "lastIndexOf"'))
const end = runtime.indexOf('        endSearch :=', start)
assert.ok(start > 0 && end > start)
const oldSearch = runtime.slice(0, start) + '            return ts_runtime_stringLastIndexOf(text, needle, position)\n        }\n' + runtime.slice(end)
const marker = oldSearch.lastIndexOf('`;')
assert.ok(marker > 0)
const baseline = oldSearch.slice(0, marker) + `ts_runtime_stringLastIndexOf(text, needle, position) {
    if needle == ""
        return Float(position)
    offset := Min(position, StrLen(text) - StrLen(needle))
    while offset >= 0 {
        if ts_runtime_stringMatchesAt(text, needle, offset)
            return Float(offset)
        offset--
    }
    return -1.0
}` + oldSearch.slice(marker)
writeFileSync(runtimePath, baseline.replace(
  'return value is String ? value : ts_runtime_toString(ts_runtime_toPrimitive(value, "string"))',
  'return ts_runtime_toString(ts_runtime_toPrimitive(value, "string"))',
))

const splitPath = join(destination, 'dist/backend/string-transform-runtime.js')
const split = readFileSync(splitPath, 'utf8')
const separator = split.indexOf('    if !IsSet(separator)')
const length = split.indexOf('    length := StrLen(text)', separator)
assert.ok(separator > 0 && length > separator)
writeFileSync(splitPath, split.slice(0, separator) + `    if !count
        return []
    if !IsSet(separator) || separator == ts_runtime_undefined()
        return [text]
    if separator is ts_runtime_RegExp
        return ts_runtime_splitRegExp(text, separator, count)
    separator := ts_runtime_stringCoerce(separator)
` + split.slice(length))
