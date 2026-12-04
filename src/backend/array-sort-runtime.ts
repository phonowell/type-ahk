export const arraySortRuntime = `ts_runtime_arraySort(items, compare := unset, extra*) {
    return ts_runtime_arraySortValues(items, false, compare?)
}

ts_runtime_arrayToSorted(items, compare := unset, extra*) {
    return ts_runtime_arraySortValues(items, true, compare?)
}

ts_runtime_arraySortValues(items, copy, compare := unset) {
    if IsSet(compare) && compare != ts_runtime_undefined() && ts_runtime_typeOf(compare) != "function"
        throw TypeError("Array comparator must be callable")
    compare := IsSet(compare) && compare != ts_runtime_undefined()
        ? ts_runtime_bindReceiver(compare, ts_runtime_undefined()) : false
    length := items.Length
    values := []
    undefinedCount := 0
    Loop length {
        if !copy && !items.Has(A_Index)
            continue
        value := ts_runtime_arrayAt(items, A_Index - 1)
        if value == ts_runtime_undefined()
            undefinedCount++
        else
            values.Push(value)
    }
    values := ts_runtime_stableSort(values, compare)
    target := copy ? [] : items
    for index, value in values {
        if index > target.Length
            target.Length := index
        target[index] := value
    }
    written := values.Length + undefinedCount
    if written > target.Length
        target.Length := written
    Loop undefinedCount
        target[values.Length + A_Index] := ts_runtime_undefined()
    if !copy {
        Loop Max(0, Min(length, target.Length) - written) {
            if target.Has(written + A_Index)
                target.Delete(written + A_Index)
        }
    }
    return target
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
    first := ts_runtime_stringCoerce(left)
    second := ts_runtime_stringCoerce(right)
    return DllCall("CompareStringOrdinal", "Ptr", StrPtr(first), "Int", StrLen(first),
        "Ptr", StrPtr(second), "Int", StrLen(second), "Int", false, "Int") == 3
}`
