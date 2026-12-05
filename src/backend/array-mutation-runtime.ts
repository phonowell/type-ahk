export const arrayMutationRuntime = `ts_runtime_arrayShift(items, extra*) {
    if !items.Length
        return ts_runtime_undefined()
    value := ts_runtime_arrayAt(items, 0)
    items.RemoveAt(1, 1)
    return value
}

ts_runtime_arrayUnshift(items, values*) {
    if values.Length
        ts_runtime_arrayShiftTail(items, 1, items.Length, values.Length)
    for index, value in values
        items[index] := value
    return Float(items.Length)
}

ts_runtime_arraySplice(items, arguments*) {
    length := items.Length
    start := arguments.Length ? ts_runtime_relativeIndex(ts_runtime_toInteger(arguments[1]), length) : 0
    count := ts_runtime_spliceCount(arguments, length - start)
    values := ts_runtime_spliceValues(arguments)
    removed := []
    removed.Length := count
    Loop count {
        if items.Has(start + A_Index)
            removed[A_Index] := items[start + A_Index]
    }
    ts_runtime_arrayShiftTail(items, start + count + 1, length, values.Length - count)
    for index, value in values
        items[start + index] := value
    return removed
}

ts_runtime_arrayToSpliced(items, arguments*) {
    length := items.Length
    start := arguments.Length ? ts_runtime_relativeIndex(ts_runtime_toInteger(arguments[1]), length) : 0
    count := ts_runtime_spliceCount(arguments, length - start)
    result := []
    Loop start
        result.Push(ts_runtime_arrayAt(items, A_Index - 1))
    result.Push(ts_runtime_spliceValues(arguments)*)
    Loop length - start - count
        result.Push(ts_runtime_arrayAt(items, start + count + A_Index - 1))
    return result
}

ts_runtime_spliceCount(arguments, remaining) {
    if !arguments.Length
        return 0
    if arguments.Length == 1
        return remaining
    return Min(remaining, Max(0, ts_runtime_toInteger(arguments[2])))
}

ts_runtime_spliceValues(arguments) {
    values := []
    Loop Max(0, arguments.Length - 2)
        values.Push(arguments[A_Index + 2])
    return values
}

ts_runtime_arrayShiftTail(items, first, oldLength, delta) {
    length := oldLength + delta
    if length >= 4294967296
        throw ts_runtime_RangeError("Invalid array length")
    if length > items.Length
        items.Length := length
    if delta {
        Loop oldLength - first + 1 {
            from := delta > 0 ? oldLength - A_Index + 1 : first + A_Index - 1
            ts_runtime_arrayMoveSlot(items, from, from + delta)
        }
    }
    items.Length := length
}

ts_runtime_arrayMoveSlot(items, source, target) {
    if items.Has(source) {
        if target > items.Length
            items.Length := target
        items[target] := items[source]
    } else if items.Has(target)
        items.Delete(target)
}

ts_runtime_arrayReverse(items, extra*) {
    length := items.Length
    Loop length // 2 {
        first := A_Index
        last := length - first + 1
        hasFirst := items.Has(first)
        if hasFirst
            value := items[first]
        ts_runtime_arrayMoveSlot(items, last, first)
        if hasFirst
            items[last] := value
        else if items.Has(last)
            items.Delete(last)
    }
    return items
}

ts_runtime_arrayToReversed(items, extra*) {
    result := []
    Loop items.Length
        result.Push(ts_runtime_arrayAt(items, items.Length - A_Index))
    return result
}

ts_runtime_arrayWith(items, index := unset, value := unset, extra*) {
    length := items.Length
    position := ts_runtime_toInteger(index ?? ts_runtime_undefined())
    if position < 0
        position += length
    if position < 0 || position >= length
        throw ts_runtime_RangeError("Array index is outside the array")
    replacement := value ?? ts_runtime_undefined()
    result := []
    Loop length
        result.Push(A_Index - 1 == position ? replacement : ts_runtime_arrayAt(items, A_Index - 1))
    return result
}

ts_runtime_arrayFill(items, value := unset, start := unset, finish := unset, extra*) {
    length := items.Length
    first := ts_runtime_relativeIndex(ts_runtime_toInteger(start ?? ts_runtime_undefined()), length)
    last := IsSet(finish) && finish != ts_runtime_undefined()
        ? ts_runtime_relativeIndex(ts_runtime_toInteger(finish), length) : length
    if last <= first
        return items
    if last > items.Length
        items.Length := last
    replacement := value ?? ts_runtime_undefined()
    Loop last - first
        items[first + A_Index] := replacement
    return items
}

ts_runtime_arrayCopyWithin(items, target := unset, start := unset, finish := unset, extra*) {
    length := items.Length
    destination := ts_runtime_relativeIndex(ts_runtime_toInteger(target ?? ts_runtime_undefined()), length)
    first := ts_runtime_relativeIndex(ts_runtime_toInteger(start ?? ts_runtime_undefined()), length)
    last := IsSet(finish) && finish != ts_runtime_undefined()
        ? ts_runtime_relativeIndex(ts_runtime_toInteger(finish), length) : length
    count := Max(0, Min(last - first, length - destination))
    backwards := first < destination && destination < first + count
    Loop count {
        offset := backwards ? count - A_Index : A_Index - 1
        ts_runtime_arrayMoveSlot(items, first + offset + 1, destination + offset + 1)
    }
    return items
}`
