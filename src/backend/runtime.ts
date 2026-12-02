import type { RuntimeFunction } from '../ahk.js'
import { asyncRuntime } from './async-runtime.js'
import { generatorRuntime } from './generator-runtime.js'
import { disposalRuntime } from './disposal-runtime.js'
import { primitiveRuntime } from './primitive-runtime.js'
import { recordRuntime } from './record-runtime.js'

const arrayIndex = `ts_runtime_arrayIndex(items, index) {
    if (index < 0 || index >= items.Length || index != Floor(index)) {
        throw IndexError("Array index must be a whole number from 0 to length - 1", -2, index)
    }
    return Integer(index) + 1
}`

const definitions: Record<RuntimeFunction, string> = {
  ...primitiveRuntime,
  ...recordRuntime,
  ...generatorRuntime,
  async: asyncRuntime,
  dispose: disposalRuntime,
  arrayGet: `ts_runtime_arrayGet(items, index) {
    return items[ts_runtime_arrayIndex(items, index)]
}`,
  arraySet: `ts_runtime_arraySet(items, index, value) {
    items[ts_runtime_arrayIndex(items, index)] := value
    return value
}`,
  arrayPush: `ts_runtime_arrayPush(items, values*) {
    items.Push(values*)
    return Float(items.Length)
}`,
  arrayEach: `ts_runtime_arrayEach(items, callback) {
    Loop items.Length {
        callback.Call(items[A_Index], Float(A_Index - 1), items)
    }
}`,
  arrayMap: `ts_runtime_arrayMap(items, callback) {
    result := []
    Loop items.Length {
        result.Push(callback.Call(items[A_Index], Float(A_Index - 1), items))
    }
    return result
}`,
  arrayFilter: `ts_runtime_arrayFilter(items, callback) {
    result := []
    Loop items.Length {
        value := items[A_Index]
        if callback.Call(value, Float(A_Index - 1), items) {
            result.Push(value)
        }
    }
    return result
}`,
  null: `ts_runtime_null() {
    static value := Object()
    return value
}`,
  undefined: `ts_runtime_undefined() {
    static value := Object()
    return value
}`,
  isNullish: `ts_runtime_isNullish(value) {
    return IsObject(value) && (value == ts_runtime_null() || value == ts_runtime_undefined())
}`,
  strictEqual: `ts_runtime_strictEqual(left, right) {
    return Type(left) == Type(right) && left == right
}`,
  optionalField: `ts_runtime_optionalField(record, key) {
    return record.Has(key) ? record[key] : ts_runtime_undefined()
}`,
  arrayConcat: `ts_runtime_arrayConcat(parts*) {
    result := []
    for part in parts
        result.Push(part*)
    return result
}`,
  arraySnapshot: `ts_runtime_arraySnapshot(items) {
    return items.Clone()
}`,
  arrayAt: `ts_runtime_arrayAt(items, index) {
    return items.Has(Integer(index) + 1) ? items[Integer(index) + 1] : ts_runtime_undefined()
}`,
  arrayRest: `ts_runtime_arrayRest(items, start) {
    result := []
    Loop Max(items.Length - Integer(start), 0)
        result.Push(ts_runtime_arrayAt(items, start + A_Index - 1))
    return result
}`,
  objectRest: `ts_runtime_objectRest(record, excluded*) {
    result := record.Clone()
    for key in excluded {
        if result.Has(key)
            result.Delete(key)
    }
    return result
}`,
  defineField: `ts_runtime_defineField(receiver, key, value) {
    receiver.DefineProp(key, {Value: value})
}`,
  enumKey: `ts_runtime_enumKey(value) {
    return IsNumber(value) && value == Floor(value) ? String(Integer(value)) : String(value)
}`,
  template: `ts_runtime_template(site, cooked, raw) {
    static sites := Map()
    if !sites.Has(site) {
        cooked.DefineProp("Raw", {Value: raw})
        sites[site] := cooked
    }
    return sites[site]
}`,
  stringRaw: `ts_runtime_stringRaw(template, substitutions*) {
    raw := template.Raw
    text := raw[1]
    Loop raw.Length - 1 {
        if substitutions.Has(A_Index)
            text .= ts_runtime_toString(substitutions[A_Index])
        text .= raw[A_Index + 1]
    }
    return text
}`,
}

const dependencies: Partial<Record<RuntimeFunction, RuntimeFunction[]>> = {
  arrayAt: ['undefined'],
  arrayRest: ['arrayAt'],
  isNullish: ['null', 'undefined'],
  optionalField: ['undefined'],
  truthy: ['isNullish'],
  typeOf: ['undefined'],
  toString: ['numberString', 'null', 'undefined'],
  recordKeys: ['recordMap'],
  recordSpread: ['recordMap'],
  recordMap: ['undefined'],
  recordCall: ['undefined'],
  async: ['undefined', 'isNullish'],
  generator: ['undefined'],
  yieldFrom: ['generator', 'arrayAt'],
  stringRaw: ['toString'],
  dispose: ['isNullish'],
}

export function runtimeHelpers(used: ReadonlySet<RuntimeFunction>): string[] {
  const all = new Set(used)
  for (const helper of all) for (const dependency of dependencies[helper] ?? []) all.add(dependency)
  const output: string[] = []
  if (all.has('arrayGet') || all.has('arraySet')) output.push(arrayIndex, '')
  for (const helper of all) output.push(definitions[helper], '')
  return output
}
