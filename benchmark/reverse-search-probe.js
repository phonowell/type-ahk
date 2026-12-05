import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { stringOperationsRuntime } from '../dist/backend/string-runtime.js'

const current = 'ts_runtime_stringLastIndexOf'
const baseline = 'previousLastIndexOf'
const start = stringOperationsRuntime.indexOf('            width := StrLen(needle)')
const finish = stringOperationsRuntime.indexOf('\n        }', start)
const definitions = stringOperationsRuntime.slice(
  stringOperationsRuntime.indexOf('ts_runtime_stringMatchesAt(text, needle, position) {'),
  stringOperationsRuntime.indexOf('ts_runtime_stringHasNul(&text) {')
)
const original = `${current}(text, needle, position) {
    length := StrLen(text)
${stringOperationsRuntime.slice(start, finish).replace(/^ {8}/gm, '')}
}`
const previous = `${baseline}(text, needle, position) {
    if needle == ""
        return Float(position)
    offset := Min(position, StrLen(text) - StrLen(needle))
    while offset >= 0 {
        if ts_runtime_stringMatchesAt(text, needle, offset)
            return Float(offset)
        offset--
    }
    return -1.0
}`
assert.match(original, /FindStringOrdinal/)
const cases = [
  ['absent', 'a'.repeat(16_384), 'z', 16_384],
  ['near-start', '::' + '中'.repeat(16_384), '::', 16_386],
  ['near-end', 'β'.repeat(16_384) + '::', '::', 16_386],
  ['overlap', 'ab'.repeat(8192) + 'a', 'aba', 4095],
  ['nul', 'a'.repeat(8192) + '\0' + 'b'.repeat(8192), '\0b', 16_385],
  ['small-hit', 'abc', 'bc', 3],
  ['small-miss', 'abc', 'z', 3],
  ['empty-text', '', 'z', 0],
  ['empty-needle', 'abc', '', 3],
]
const directory = mkdtempSync(join(tmpdir(), 'type-ahk-reverse-'))
try {
  const script = join(directory, 'reverse.ahk')
  function assign(name, value) {
    const index = value.indexOf('\0')
    // Assign a unique string of the right length and patch the code unit in place.
    const assignment = name + ' := SubStr("x' + value.replace('\0', '~') + '", 2)\n'
    return index < 0 ? assignment : assignment +
      `NumPut("UShort", 0, StrPtr(${name}), ${index * 2})\n`
  }
  const result = {}
  const iterations = 96
  for (const [label, text, needle, offset] of cases) {
    const expected = text.lastIndexOf(needle, offset)
    const commands = []
    for (let sample = 0; sample < 14; sample++) {
      const order = sample % 2 ? [baseline, current] : [current, baseline]
      for (const search of order) commands.push(`measure(${search}, ${expected})`)
    }
    writeFileSync(script, '\uFEFF' + assign('text', text) + assign('needle', needle) + definitions + original + '\n' +
      previous + '\n' +
      commands.join('\n') + '\nExitApp()\n' +
      `measure(search, expected) {
    global text, needle
    sum := 0.0
    DllCall("QueryPerformanceCounter", "Int64*", &start := 0)
    Loop ${iterations}
        sum += search(text, needle, ${offset})
    DllCall("QueryPerformanceCounter", "Int64*", &finish := 0)
    DllCall("QueryPerformanceFrequency", "Int64*", &frequency := 0)
    if sum != expected * ${iterations}
        throw Error("Unexpected result", -1, sum)
    FileAppend(search.Name . "," . ((finish - start) * 1000.0 / frequency) . Chr(10), "*")
}\n`)
    const lines = execFileSync(process.env.AHK_EXE, ['/ErrorStdOut', script], { encoding: 'utf8' }).trim().split(/\r?\n/)
    assert.equal(lines.length, commands.length)
    const samples = { baseline: [], current: [] }
    for (const line of lines.slice(4)) {
      const [search, wall] = line.split(',')
      const target = search === baseline ? samples.baseline : samples.current
      const duration = Number(wall)
      assert.ok(Number.isFinite(duration) && duration > 0, line)
      target.push(duration)
    }
    result[label] = { length: text.length, offset, expected, iterations, samples }
  }
  mkdirSync('dist', { recursive: true })
  writeFileSync('dist/reverse-search.json', JSON.stringify({ helperBytes: { baseline: Buffer.byteLength(previous) - baseline.length + current.length, current: Buffer.byteLength(original) }, cases: result }, null, 2) + '\n')
} finally {
  rmSync(directory, { recursive: true, force: true })
}
