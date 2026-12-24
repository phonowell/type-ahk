import { arrayPrototypeMethods } from '../array-methods.js'
import { randomRuntime } from './math-runtime.js'
import type { CollectionPlan } from '../ahk.js'

// Concrete operations for a closed scalar collection graph. Only reachable
// declarations enter the output. Keep key encoding and number conversion
// shared with the general runtime, including NaN, negative zero and holes.
// Resolver and implementation are distinct symbols. A lookup-only program
// should not pay for a writer (or even key conversion for an empty Map).
const methods = ['Get', 'Set', 'Clear', 'Delete', 'Has'].map(method =>
  `ts_runtime_map${method}(receiver, probe := false) => ts_runtime_privateMap${method}`).join('\n')

export const collectionLeaves = `class ts_runtime_JSMap {
    __New() {
        this.Lookup := Map()
    }
}

ts_runtime_privateMapSet(receiver, key, value) {
    receiver.Lookup[ts_runtime_collectionKey(key)] := [0, key, value]
    return receiver
}

ts_runtime_privateMapGet(receiver, key) {
    slot := receiver.Lookup.Get(ts_runtime_collectionKey(key), false)
    return slot ? slot[3] : ts_runtime_undefined()
}

ts_runtime_privateMapClear(receiver) {
    receiver.Lookup.Clear()
    return ts_runtime_undefined()
}

ts_runtime_privateMapHas(receiver, key) => receiver.Lookup.Has(ts_runtime_collectionKey(key))

ts_runtime_privateMapDelete(receiver, key) {
    id := ts_runtime_collectionKey(key)
    if !receiver.Lookup.Has(id)
        return false
    receiver.Lookup.Delete(id)
    return true
}

${methods}

${randomRuntime}

ts_runtime_mathMethod(key) => ts_runtime_random
ts_runtime_arrayLikeHas(items, index) => ts_runtime_arrayLikeReadPresent(items, index, &value)
ts_runtime_toPrimitive(value, hint := "default") => value
ts_runtime_stringCoerce(value) => ts_runtime_toString(value)

ts_runtime_dynamicWrite(items, key, value) {
    if key != "length"
        return ts_runtime_arraySet(items, Integer(key), value)
    length := Integer(value)
    if length > 4294967295
        throw TypeError("Invalid array length")
    if ObjHasOwnProp(items, "ts_runtime_arrayPropertyState") {
        items.ts_runtime_arrayPropertyState.SparseLength := length
        if items.Length > length
            items.Length := length
    } else
        items.Length := length
    return value
}

ts_runtime_privateSize() => true
ts_runtime_arrayLike(value) => value
ts_runtime_arrayLikeLength(value) => ts_runtime_arraySize(value)
ts_runtime_arraySize(items) => ObjHasOwnProp(items, "ts_runtime_arrayPropertyState") ? items.ts_runtime_arrayPropertyState.SparseLength : items.Length
ts_runtime_arrayHasIndexedPrototype() => false

ts_runtime_arraySlice(items) {
    copy := items.Clone()
    if ObjHasOwnProp(items, "ts_runtime_arrayPropertyState") {
        state := items.ts_runtime_arrayPropertyState
        copy.ts_runtime_arrayPropertyState := {SparseLength: state.SparseLength, Slots: state.Slots.Clone()}
    }
    return copy
}

ts_runtime_arrayCreate(length) {
    if !(length is Float)
        return [length]
    if !(length >= 0 && length <= 4294967295 && Integer(length) == length)
        throw TypeError("Invalid array length")
    items := []
    if length > 16777216
        items.ts_runtime_arrayPropertyState := {SparseLength: Integer(length), Slots: Map()}
    else
        items.Length := Integer(length)
    return items
}

ts_runtime_arraySpeciesCreate(items, length, &fresh) {
    fresh := true
    return ts_runtime_arrayCreate(Float(length))
}

ts_runtime_arraySet(items, index, value) {
    slot := Integer(index) + 1
    if slot > 16777216 || ObjHasOwnProp(items, "ts_runtime_arrayPropertyState") {
        if !ObjHasOwnProp(items, "ts_runtime_arrayPropertyState")
            items.ts_runtime_arrayPropertyState := {SparseLength: items.Length, Slots: Map()}
        state := items.ts_runtime_arrayPropertyState
        state.SparseLength := Max(state.SparseLength, slot)
        if slot > items.Length
            return state.Slots[slot] := value
    }
    if items.Length < slot
        items.Length := slot
    return items[slot] := value
}

ts_runtime_arrayDefineElement(items, index, value) => ts_runtime_arraySet(items, index, value)

ts_runtime_arrayPush(items, values*) {
    if !ObjHasOwnProp(items, "ts_runtime_arrayPropertyState") && items.Length + values.Length <= 16777216 {
        if values.Length
            items.Push(values*)
        return Float(items.Length)
    }
    length := ts_runtime_arraySize(items)
    for value in values {
        if length >= 4294967295
            throw TypeError("Invalid array length")
        ts_runtime_arraySet(items, length++, value)
    }
    return Float(length)
}

ts_runtime_arrayGet(items, index) {
    return ts_runtime_arrayLikeReadPresent(items, index, &value) ? value : ts_runtime_undefined()
}

ts_runtime_arrayLikeGet(items, index) => ts_runtime_arrayGet(items, index)

ts_runtime_arrayLikeReadPresent(items, index, &value) {
    slot := Integer(index) + 1
    if slot <= items.Length && items.Has(slot)
        value := items[slot]
    else if ObjHasOwnProp(items, "ts_runtime_arrayPropertyState") && items.ts_runtime_arrayPropertyState.Slots.Has(slot)
        value := items.ts_runtime_arrayPropertyState.Slots[slot]
    else
        return false
    return true
}

ts_runtime_dynamicDelete(items, index) {
    slot := Integer(index) + 1
    if slot <= items.Length && items.Has(slot)
        items.Delete(slot)
    else if ObjHasOwnProp(items, "ts_runtime_arrayPropertyState") && items.ts_runtime_arrayPropertyState.Slots.Has(slot)
        items.ts_runtime_arrayPropertyState.Slots.Delete(slot)
    return true
}

ts_runtime_invariantNumbers(items) {
    if items.Length > 1000000 || ObjHasOwnProp(items, "ts_runtime_arrayPropertyState")
        return false
    for value in items {
        if IsSet(value) && !(value is Float)
            return false
    }
    return true
}

ts_runtime_functionSource(callback, *) => callback

ts_runtime_arrayMap(items, callback) {
    result := ts_runtime_arrayCreate(Float(ts_runtime_arraySize(items)))
    for slot, value in items {
        if IsSet(value)
            result[slot] := callback(value)
    }
    if ObjHasOwnProp(items, "ts_runtime_arrayPropertyState") {
        for slot, value in items.ts_runtime_arrayPropertyState.Slots
            ts_runtime_arraySet(result, slot - 1, callback(value))
    }
    return result
}

ts_runtime_stringConvert(value) => ts_runtime_toString(value)
ts_runtime_toNumeric(value) => ts_runtime_primitiveToNumeric(value)
ts_runtime_stepNumeric(value, increment) => increment ? value + 1.0 : value - 1.0

ts_runtime_arithmetic(operator, left, right) {
    if !(left is Float && right is Float) {
        if operator == "+" && (left is String || right is String)
            return ts_runtime_toString(left) . ts_runtime_toString(right)
        left := ts_runtime_primitiveToNumeric(left)
        right := ts_runtime_primitiveToNumeric(right)
    }
    switch operator {
    case "+": return left + right
    case "-": return left - right
    case "*": return left * right
    case "/": return ts_runtime_numberDivide(left, right)
    case "%": return ts_runtime_numberRemainder(left, right)
    case "**": return ts_runtime_numberPower(left, right)
    }
}`

// The caller has proved a finite set of keys on private receivers. Reading
// a method still precedes argument evaluation. The selected implementation
// receives the original receiver and all evaluated arguments exactly once.
export function collectionDispatch(plan: CollectionPlan): string {
  if (!plan.methods.size) return plan.readsSize ? 'ts_runtime_dynamicRead(receiver, key) => Float(receiver.Lookup.Count)' : ''
  const cases = [...plan.methods].map(([key, shape]) => {
    const target = shape === 'array' ? arrayPrototypeMethods[key] : `ts_runtime_map${key[0]!.toUpperCase()}${key.slice(1)}(receiver)`
    return `    if key == "${key}"\n        return ${target}`
  })
  if (plan.readsSize) cases.push('    if key == "size"\n        return Float(receiver.Lookup.Count)')
  return `ts_runtime_dynamicRead(receiver, key) {
${cases.join('\n')}
    throw TypeError("Invalid collection key")
}

ts_runtime_dynamicInvoke(callback, receiver, args*) => callback(receiver, args*)`
}
