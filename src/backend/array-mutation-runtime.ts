export const arrayMutationRuntime = `ts_runtime_arrayShift(items, extra*) {
    items := ts_runtime_arrayLike(items)
    length := ts_runtime_arrayLikeLength(items)
    value := length ? ts_runtime_arrayLikeGet(items, 0) : ts_runtime_undefined()
    if length
        ts_runtime_arrayShiftTail(items, 1, length, -1)
    ts_runtime_dynamicWrite(items, "length", Float(Max(0, length - 1)))
    return value
}

ts_runtime_arrayUnshift(items, values*) {
    items := ts_runtime_arrayLike(items)
    length := ts_runtime_arrayLikeLength(items)
    if values.Length
        ts_runtime_arrayShiftTail(items, 0, length, values.Length)
    for index, value in values
        ts_runtime_dynamicWrite(items, String(index - 1), value)
    length := Float(length + values.Length)
    ts_runtime_dynamicWrite(items, "length", length)
    return length
}

ts_runtime_arraySplice(items, arguments*) {
    items := ts_runtime_arrayLike(items)
    length := ts_runtime_arrayLikeLength(items)
    start := arguments.Length ? ts_runtime_relativeIndex(ts_runtime_toInteger(arguments[1]), length) : 0
    count := ts_runtime_spliceCount(arguments, length - start)
    values := ts_runtime_spliceValues(arguments)
    removed := ts_runtime_arraySpeciesCreate(items, count)
    Loop count {
        index := Integer(start + A_Index - 1)
        if ts_runtime_arrayLikeHas(items, index)
            ts_runtime_arrayDefineElement(removed, A_Index - 1, ts_runtime_arrayLikeGet(items, index))
    }
    ts_runtime_dynamicWrite(removed, "length", Float(count))
    delta := values.Length - count
    ts_runtime_arrayShiftTail(items, start + count, length, delta)
    for index, value in values
        ts_runtime_dynamicWrite(items, String(Integer(start + index - 1)), value)
    ts_runtime_dynamicWrite(items, "length", Float(length + delta))
    return removed
}

ts_runtime_arrayToSpliced(items, arguments*) {
    items := ts_runtime_arrayLike(items)
    length := ts_runtime_arrayLikeLength(items)
    start := arguments.Length ? ts_runtime_relativeIndex(ts_runtime_toInteger(arguments[1]), length) : 0
    count := ts_runtime_spliceCount(arguments, length - start)
    values := ts_runtime_spliceValues(arguments)
    result := []
    size := length - count + values.Length
    if size > 9007199254740991
        throw TypeError("Invalid array-like length")
    ts_runtime_setArrayLength(result, Float(size))
    Loop start
        result[A_Index] := ts_runtime_arrayLikeGet(items, A_Index - 1)
    for index, value in values
        result[start + index] := value
    Loop length - start - count
        result[start + values.Length + A_Index] := ts_runtime_arrayLikeGet(items, Integer(start + count + A_Index - 1))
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
    if length > 9007199254740991
        throw TypeError("Invalid array-like length")
    if delta {
        Loop oldLength - first {
            source := delta > 0 ? oldLength - A_Index : first + A_Index - 1
            ts_runtime_arrayMoveSlot(items, Integer(source), Integer(source + delta))
        }
        if delta < 0 {
            Loop -delta
                ts_runtime_dynamicDelete(items, String(oldLength - A_Index))
        }
    }
}

ts_runtime_arrayMoveSlot(items, source, target) {
    if ts_runtime_arrayLikeHas(items, source)
        ts_runtime_dynamicWrite(items, String(target), ts_runtime_arrayLikeGet(items, source))
    else
        ts_runtime_dynamicDelete(items, String(target))
}

ts_runtime_arrayReverse(items, extra*) {
    items := ts_runtime_arrayLike(items)
    length := ts_runtime_arrayLikeLength(items)
    Loop length // 2 {
        first := A_Index - 1
        last := length - A_Index
        hasFirst := ts_runtime_arrayLikeHas(items, first)
        if hasFirst
            value := ts_runtime_arrayLikeGet(items, first)
        hasLast := ts_runtime_arrayLikeHas(items, last)
        if hasLast {
            later := ts_runtime_arrayLikeGet(items, last)
            ts_runtime_dynamicWrite(items, String(first), later)
            if hasFirst
                ts_runtime_dynamicWrite(items, String(last), value)
            else
                ts_runtime_dynamicDelete(items, String(last))
        } else if hasFirst {
            ts_runtime_dynamicDelete(items, String(first))
            ts_runtime_dynamicWrite(items, String(last), value)
        }
    }
    return items
}

ts_runtime_arrayToReversed(items, extra*) {
    items := ts_runtime_arrayLike(items)
    length := ts_runtime_arrayLikeLength(items)
    result := []
    ts_runtime_setArrayLength(result, Float(length))
    Loop length
        result[A_Index] := ts_runtime_arrayLikeGet(items, length - A_Index)
    return result
}

ts_runtime_arrayWith(items, index := unset, value := unset, extra*) {
    items := ts_runtime_arrayLike(items)
    length := ts_runtime_arrayLikeLength(items)
    position := ts_runtime_toInteger(index ?? ts_runtime_undefined())
    if position < 0
        position += length
    if position < 0 || position >= length
        throw ts_runtime_RangeError("Array index is outside the array")
    replacement := value ?? ts_runtime_undefined()
    result := []
    ts_runtime_setArrayLength(result, Float(length))
    Loop length
        result[A_Index] := A_Index - 1 == position ? replacement : ts_runtime_arrayLikeGet(items, A_Index - 1)
    return result
}

ts_runtime_arrayFill(items, value := unset, start := unset, finish := unset, extra*) {
    items := ts_runtime_arrayLike(items)
    length := ts_runtime_arrayLikeLength(items)
    first := ts_runtime_relativeIndex(ts_runtime_toInteger(start ?? ts_runtime_undefined()), length)
    last := IsSet(finish) && finish != ts_runtime_undefined()
        ? ts_runtime_relativeIndex(ts_runtime_toInteger(finish), length) : length
    if last <= first
        return items
    replacement := value ?? ts_runtime_undefined()
    if Type(items) == "Array" && last <= items.Length && !ObjHasOwnProp(items, "ts_runtime_arrayPropertyState")
        && !ObjHasOwnProp(items, "ts_runtime_prototypeOverride") && !ts_runtime_arrayHasIndexedPrototype() {
        Loop last - first
            items[Integer(first) + A_Index] := replacement
    } else {
        Loop last - first
            ts_runtime_dynamicWrite(items, String(Integer(first + A_Index - 1)), replacement)
    }
    return items
}

ts_runtime_arrayCopyWithin(items, target := unset, start := unset, finish := unset, extra*) {
    items := ts_runtime_arrayLike(items)
    length := ts_runtime_arrayLikeLength(items)
    destination := ts_runtime_relativeIndex(ts_runtime_toInteger(target ?? ts_runtime_undefined()), length)
    first := ts_runtime_relativeIndex(ts_runtime_toInteger(start ?? ts_runtime_undefined()), length)
    last := IsSet(finish) && finish != ts_runtime_undefined()
        ? ts_runtime_relativeIndex(ts_runtime_toInteger(finish), length) : length
    count := Max(0, Min(last - first, length - destination))
    backwards := first < destination && destination < first + count
    Loop count {
        offset := backwards ? count - A_Index : A_Index - 1
        ts_runtime_arrayMoveSlot(items, Integer(first + offset), Integer(destination + offset))
    }
    return items
}`
