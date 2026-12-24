import { typedArrayOperations } from '../typed-arrays.js'

const operations = [
  { keys: ['join'], body: `        separator := first == ts_runtime_undefined() ? "," : ts_runtime_stringCoerce(first)
        text := ""
        Loop length {
            value := view.Read(A_Index - 1)
            text .= (A_Index == 1 ? "" : separator) . (ts_runtime_isNullish(value) ? "" : ts_runtime_stringCoerce(value))
        }
        return text` },
  { keys: ['toLocaleString'], body: `        text := ""
        Loop length {
            value := view.Read(A_Index - 1)
            if A_Index > 1
                text .= ","
            if ts_runtime_isNullish(value)
                continue
            methodValue := ts_runtime_dynamicRead(value, "toLocaleString")
            text .= ts_runtime_stringCoerce(ts_runtime_dynamicInvoke(methodValue, value, first, second))
        }
        return text` },
  { keys: ['includes', 'indexOf', 'lastIndexOf'], body: `        return ts_runtime_typedArraySearch(view, method, first, args.Length > 1, second)` },
  { keys: ['fill'], body: `        converted := view.Convert(first)
        start := ts_runtime_relativeIndex(ts_runtime_toInteger(second), length)
        finish := args.Length > 2 && args[3] != ts_runtime_undefined()
            ? ts_runtime_relativeIndex(ts_runtime_toInteger(args[3]), length) : length
        view.RequireValid()
        Loop Max(0, Min(finish, view.Count) - start)
            view.Store(start + A_Index - 1, converted)
        return view` },
  { keys: ['copyWithin'], body: `        target := ts_runtime_relativeIndex(ts_runtime_toInteger(first), length)
        start := ts_runtime_relativeIndex(ts_runtime_toInteger(second), length)
        finish := args.Length > 2 && args[3] != ts_runtime_undefined()
            ? ts_runtime_relativeIndex(ts_runtime_toInteger(args[3]), length) : length
        count := Max(0, Min(length - target, finish - start))
        if !count
            return view
        view.RequireValid()
        limit := view.Count
        count := Min(count, limit - target, limit - start)
        if count > 0
            ts_runtime_TypedArray_Move(view, target, start, count)
        return view` },
  { keys: ['with'], body: `        index := ts_runtime_toInteger(first)
        if index < 0
            index += length
        replacement := view.Convert(second)
        if index < 0 || index >= view.Count
            throw ts_runtime_RangeError("Typed array index is outside the array")
        output := view.Create(Float(length))
        Loop length {
            position := A_Index - 1
            if position == index
                output.Store(position, replacement)
            else
                output.Write(position, view.Read(position))
        }
        return output` },
  { keys: ['reverse', 'toReversed'], body: `        output := method == "reverse" ? view : view.Create(view)
        Loop length // 2 {
            low := A_Index - 1
            high := length - A_Index
            value := output.Read(low)
            output.Write(low, output.Read(high))
            output.Write(high, value)
        }
        return output` },
  { keys: ['sort', 'toSorted'], body: `        return ts_runtime_typedArraySort(view, method == "toSorted", first)` },
]
const specialized = new Set(operations.flatMap(item => item.keys))
export function typedOperations(keys?: ReadonlySet<string>) {
  const wants = (key: string) => !keys || key === 'join' || keys.has(key)
  const cases = operations.flatMap(({ keys, body }) => {
    const labels = keys.filter(wants).map(key => JSON.stringify(key))
    return labels.length ? [`    case ${labels.join(', ')}:\n${body}`] : []
  })
  const callbacks = [...typedArrayOperations].some(key => !specialized.has(key) && wants(key))
  return `ts_runtime_typedArrayOperation(method, view, args*) {
    if !(view is ts_runtime_TypedArray)
        throw TypeError("Expected a typed array receiver")
    view.RequireValid()
    length := view.Count
    first := args.Length ? args[1] : ts_runtime_undefined()
    second := args.Length > 1 ? args[2] : ts_runtime_undefined()
    switch method {
${cases.join('\n')}
    }${callbacks ? '\n    return ts_runtime_typedArrayCallback(view, method, args*)' : ''}
}

ts_runtime_typedArraySearch(view, method, needle, hasStart, start) {
    length := view.Count
    if !length
        return method == "includes" ? false : -1.0
    backwards := method == "lastIndexOf"
    index := hasStart ? ts_runtime_toInteger(start) : backwards ? length - 1 : 0
    if index < 0
        index := length + index
    index := backwards ? Min(length - 1, index) : Max(0, index)
    while index >= 0 && index < length {
        if method != "includes" && index >= view.Count {
            if !backwards
                break
            index := view.Count - 1
            continue
        }
        candidate := view.Read(index)
        if ts_runtime_strictEqual(candidate, needle) ||
            (method == "includes" && ts_runtime_numberIsNaN(candidate) && ts_runtime_numberIsNaN(needle))
            return method == "includes" ? true : Float(index)
        index += backwards ? -1 : 1
    }
    return method == "includes" ? false : -1.0
}

ts_runtime_typedArrayCallback(view, method, args*) {
    callback := args.Length ? args[1] : ts_runtime_undefined()
    if ts_runtime_typeOf(callback) != "function"
        throw TypeError("Expected a callable typed array callback")
    length := view.Count
    backwards := method == "findLast" || method == "findLastIndex" || method == "reduceRight"
    reduces := method == "reduce" || method == "reduceRight"
    initial := args.Length > 1
    next := initial ? args[2] : ts_runtime_undefined()
    if reduces && !initial && !length
        throw TypeError("Reduce of empty typed array with no initial value")
    bound := ts_runtime_bindReceiver(callback, reduces ? ts_runtime_undefined() : next)
${wants('map') ? `    if method == "map"
        output := ts_runtime_typedSpeciesCreate(view, Float(length))` : ''}
${wants('filter') ? `    if method == "filter"
        kept := []` : ''}
    Loop length {
        index := backwards ? length - A_Index : A_Index - 1
        value := view.Read(index)
        if reduces {
            next := initial ? bound.Call(next, value, Float(index), view) : value
            initial := true
            continue
        }
        result := bound.Call(value, Float(index), view)
${wants('map') ? `        if method == "map" {
            output.Write(index, result)
            continue
        }` : ''}
        if method == "forEach"
            continue
        found := ts_runtime_truthy(result)
        switch method {
        case "every":
            if !found
                return false
        case "some":
            if found
                return true
        case "find", "findLast":
            if found
                return value
        case "findIndex", "findLastIndex":
            if found
                return Float(index)
${wants('filter') ? `        case "filter":
            if found
                kept.Push(value)` : ''}
        }
    }
    switch method {
${wants('map') ? `    case "map": return output` : ''}
${wants('filter') ? `    case "filter":
        output := ts_runtime_typedSpeciesCreate(view, Float(kept.Length))
        for index, value in kept
            output.Write(index - 1, value)
        return output` : ''}
    case "reduce", "reduceRight": return next
    case "every": return true
    case "some": return false
    case "findIndex", "findLastIndex": return -1.0
    }
    return ts_runtime_undefined()
}

ts_runtime_typedArraySort(view, copy, compare) {
    if compare != ts_runtime_undefined() && ts_runtime_typeOf(compare) != "function"
        throw TypeError("Typed array comparator must be callable")
    compare := compare == ts_runtime_undefined() ? ts_runtime_typedArrayOrder
        : ts_runtime_bindReceiver(compare, ts_runtime_undefined())
    values := []
    Loop view.Count
        values.Push(view.Read(A_Index - 1))
    sorted := ts_runtime_stableSort(values, compare)
    output := copy ? view.Create(Float(view.Count)) : view
    for index, value in sorted
        output.Write(index - 1, value)
    return output
}

ts_runtime_typedArrayOrder(first, second) {
    if first is ts_runtime_BigInt
        return Float(ts_runtime_bigDigitsOrder(first.Digits, second.Digits))
    if ts_runtime_numberIsNaN(first)
        return ts_runtime_numberIsNaN(second) ? 0.0 : 1.0
    if ts_runtime_numberIsNaN(second)
        return -1.0
    if first == 0 && second == 0
        return Float(ts_runtime_numberNegative(second) - ts_runtime_numberNegative(first))
    return first < second ? -1.0 : first > second ? 1.0 : 0.0
}`
}

export const typedArrayOperationsRuntime = typedOperations()
