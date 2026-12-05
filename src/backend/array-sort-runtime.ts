export const arraySortRuntime = `ts_runtime_arraySort(items, compare := unset, extra*) {
    return ts_runtime_arraySortValues(items, false, compare?)
}

ts_runtime_arrayToSorted(items, compare := unset, extra*) {
    return ts_runtime_arraySortValues(items, true, compare?)
}

ts_runtime_arraySortValues(items, copy, compare := unset) {
    missing := ts_runtime_undefined()
    compare := compare ?? missing
    if compare != missing && ts_runtime_typeOf(compare) != "function"
        throw TypeError("Array comparator must be callable")
    compare := compare == missing ? false : ts_runtime_bindReceiver(compare, missing)
    items := ts_runtime_arrayLike(items)
    length := ts_runtime_arrayLikeLength(items)
    if copy && length > 4294967295
        throw ts_runtime_RangeError("Invalid array length")
    values := []
    undefinedCount := 0
    Loop length {
        index := A_Index - 1
        if !copy && !ts_runtime_arrayLikeHas(items, index)
            continue
        value := ts_runtime_arrayLikeGet(items, index)
        if value == missing
            undefinedCount++
        else
            values.Push(value)
    }
    values := ts_runtime_stableSort(values, compare)
    if copy {
        Loop undefinedCount
            values.Push(missing)
        return values
    }
    count := values.Length
    for index, value in values
        ts_runtime_dynamicWrite(items, String(index - 1), value)
    Loop undefinedCount
        ts_runtime_dynamicWrite(items, String(count + A_Index - 1), missing)
    written := count + undefinedCount
    Loop length - written
        ts_runtime_dynamicDelete(items, String(written + A_Index - 1))
    return items
}

ts_runtime_stableSort(values, compare) {
    size := values.Length
    if size < 2
        return values
    buffer := []
    buffer.Length := size
    width := 1
    while width < size {
        first := 1
        while first <= size {
            left := first
            middle := Min(first + width, size + 1)
            right := middle
            end := Min(middle + width, size + 1)
            index := first
            while index < end {
                if right == end || (left < middle && !ts_runtime_sortAfter(values[left], values[right], compare))
                    buffer[index++] := values[left++]
                else
                    buffer[index++] := values[right++]
            }
            first := end
        }
        swap := values, values := buffer, buffer := swap
        width *= 2
    }
    return values
}

ts_runtime_sortAfter(left, right, compare) {
    if compare {
        order := compare.Call(left, right)
        if order is Float
            return order > 0
        order := ts_runtime_toNumeric(order)
        if !(order is Float)
            throw TypeError("Cannot convert BigInt comparator result to Number")
        return order > 0
    }
    return ts_runtime_utf16Order(left is String ? left : ts_runtime_stringCoerce(left),
        right is String ? right : ts_runtime_stringCoerce(right)) > 0
}`
