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
    length := items.Length
    values := []
    undefinedCount := 0
    for index, value in items {
        if index > length
            break
        if IsSet(value) && value != missing
            values.Push(value)
        else if copy || IsSet(value)
            undefinedCount++
    }
    values := ts_runtime_stableSort(values, compare)
    count := values.Length
    target := copy ? values : items
    written := count + undefinedCount
    if written > target.Length
        target.Length := written
    if !copy {
        for index, value in values
            target[index] := value
    }
    Loop undefinedCount
        target[count + A_Index] := missing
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
            while left < middle && right < end {
                leftValue := values[left]
                rightValue := values[right]
                if ts_runtime_sortAfter(leftValue, rightValue, compare) {
                    buffer[index++] := rightValue
                    right++
                } else {
                    buffer[index++] := leftValue
                    left++
                }
            }
            Loop middle - left
                buffer[index++] := values[left++]
            Loop end - right
                buffer[index++] := values[right++]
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
