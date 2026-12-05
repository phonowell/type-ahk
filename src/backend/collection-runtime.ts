export const arrayFactoryRuntime = `ts_runtime_arrayCreate(items*) {
    if items.Length == 1 && Type(items[1]) == "Float" {
        values := []
        ts_runtime_setArrayLength(values, items[1])
        return values
    }
    return items
}

ts_runtime_setArrayLength(items, value) {
    length := ts_runtime_toNumeric(value)
    if !ts_runtime_numberIsFinite(length) || length < 0 || length > 4294967295 || length != Floor(length)
        throw ts_runtime_RangeError("Invalid array length")
    items.Length := Integer(length)
    return value
}`

export const arrayFromRuntime = `ts_runtime_arrayFrom(source := unset, mapper := unset, receiver := unset, extra*) {
    if !IsSet(source) || ts_runtime_isNullish(source)
        throw TypeError("Array.from requires an iterable or array-like value")
    callback := IsSet(mapper) ? mapper : ts_runtime_undefined()
    if callback != ts_runtime_undefined() && (!IsObject(callback) || !HasMethod(callback, "Call"))
        throw TypeError("Array.from mapper must be callable")
    target := IsSet(receiver) ? receiver : ts_runtime_undefined()
    values := []
    iterator := ts_runtime_trySyncIterator(source)
    if IsObject(iterator) {
        Loop {
            result := iterator.Next()
            if ts_runtime_iteratorDone(result)
                break
            item := ts_runtime_iteratorValue(result)
            try append(item)
            catch Any as error {
                try iterator.Close()
                throw error
            }
        }
    } else {
        source := ts_runtime_arrayLike(source)
        length := ts_runtime_arrayLikeLength(source)
        if length > 4294967295
            throw ts_runtime_RangeError("Invalid array length")
        Loop length
            append(ts_runtime_arrayLikeGet(source, A_Index - 1))
    }
    return values

    append(value) {
        values.Push(callback == ts_runtime_undefined() ? value
            : ts_runtime_callWithReceiver(callback, target, value, Float(values.Length)))
    }
}`

export const arrayMethodsRuntime = `ts_runtime_arrayAppend(items, values*) {
    parts := [items]
    for value in values
        parts.Push(value is Array ? value : [value])
    return ts_runtime_arrayConcat(parts*)
}

ts_runtime_arrayFind(items, callback := unset, receiver := unset, *) {
    return ts_runtime_arrayFindAt(items, callback ?? ts_runtime_undefined(), false, false, receiver?)
}

ts_runtime_arrayPop(items, extra*) {
    if !(items is Array)
        throw TypeError("Array.pop requires an array receiver")
    length := items.Length
    if !length
        return ts_runtime_undefined()
    value := items.Has(length) ? items[length] : ts_runtime_undefined()
    items.Length := length - 1
    return value
}

ts_runtime_arrayAtIndex(items, index := unset, extra*) {
    items := ts_runtime_arrayLike(items)
    length := ts_runtime_arrayLikeLength(items)
    position := IsSet(index) ? ts_runtime_toInteger(index) : 0
    if position < 0
        position += length
    return position >= 0 && position < length ? ts_runtime_arrayLikeGet(items, Integer(position)) : ts_runtime_undefined()
}

ts_runtime_arrayJoin(items, separator := unset, extra*) {
    if !(items is Array)
        throw TypeError("Array.join requires an array receiver")
    length := items.Length
    delimiter := IsSet(separator) && separator != ts_runtime_undefined()
        ? ts_runtime_stringCoerce(separator) : ","
    return ts_runtime_arrayPrimitive(items, Map(), delimiter, length)
}

ts_runtime_arrayFlat(items, depth := unset, extra*) {
    items := ts_runtime_arrayLike(items)
    length := ts_runtime_arrayLikeLength(items)
    remaining := IsSet(depth) && depth != ts_runtime_undefined() ? ts_runtime_toInteger(depth) : 1
    result := []
    ts_runtime_arrayFlattenInto(result, items, length, remaining)
    return result
}

ts_runtime_arrayFlatMap(items, callback := unset, target := unset, extra*) {
    items := ts_runtime_arrayLike(items)
    length := ts_runtime_arrayLikeLength(items)
    callback := callback ?? ts_runtime_undefined()
    ts_runtime_requireArrayCallback(callback)
    callback := ts_runtime_bindReceiver(callback, target ?? ts_runtime_undefined())
    result := []
    Loop length {
        index := A_Index - 1
        if !ts_runtime_arrayLikeHas(items, index)
            continue
        mapped := callback.Call(ts_runtime_arrayLikeGet(items, index), Float(index), items)
        if mapped is Array
            ts_runtime_arrayFlattenInto(result, mapped, mapped.Length, 0)
        else
            result.Push(mapped)
    }
    return result
}

ts_runtime_arrayFlattenInto(result, items, length, depth) {
    Loop length {
        index := A_Index - 1
        if !ts_runtime_arrayLikeHas(items, index)
            continue
        item := ts_runtime_arrayLikeGet(items, index)
        if depth > 0 && item is Array
            ts_runtime_arrayFlattenInto(result, item, item.Length, depth - 1)
        else
            result.Push(item)
    }
}

ts_runtime_arraySome(items, callback := unset, target := unset, extra*) => ts_runtime_arrayQuantify(items, callback ?? ts_runtime_undefined(), false, target?)
ts_runtime_arrayEvery(items, callback := unset, target := unset, extra*) => ts_runtime_arrayQuantify(items, callback ?? ts_runtime_undefined(), true, target?)

ts_runtime_arrayQuantify(items, callback, every, target := unset) {
    items := ts_runtime_arrayLike(items)
    length := ts_runtime_arrayLikeLength(items)
    ts_runtime_requireArrayCallback(callback)
    callback := ts_runtime_bindReceiver(callback, target ?? ts_runtime_undefined())
    Loop length {
        index := A_Index - 1
        if ts_runtime_arrayLikeHas(items, index) {
            matches := ts_runtime_truthy(callback.Call(ts_runtime_arrayLikeGet(items, index), Float(index), items))
            if matches != every
                return !every
        }
    }
    return every
}

ts_runtime_arrayFindIndex(items, callback := unset, target := unset, extra*) => ts_runtime_arrayFindAt(items, callback ?? ts_runtime_undefined(), false, true, target?)
ts_runtime_arrayFindLast(items, callback := unset, target := unset, extra*) => ts_runtime_arrayFindAt(items, callback ?? ts_runtime_undefined(), true, false, target?)
ts_runtime_arrayFindLastIndex(items, callback := unset, target := unset, extra*) => ts_runtime_arrayFindAt(items, callback ?? ts_runtime_undefined(), true, true, target?)

ts_runtime_arrayFindAt(items, callback, reverse, indexResult, target := unset) {
    items := ts_runtime_arrayLike(items)
    length := ts_runtime_arrayLikeLength(items)
    ts_runtime_requireArrayCallback(callback)
    callback := ts_runtime_bindReceiver(callback, target ?? ts_runtime_undefined())
    Loop length {
        index := reverse ? length - A_Index : A_Index - 1
        value := ts_runtime_arrayLikeGet(items, index)
        if ts_runtime_truthy(callback.Call(value, Float(index), items))
            return indexResult ? Float(index) : value
    }
    return indexResult ? -1.0 : ts_runtime_undefined()
}

ts_runtime_arrayIncludes(items, value := unset, start := unset, extra*) => ts_runtime_arraySearch(items, false, true, value?, start?)
ts_runtime_arrayIndexOf(items, value := unset, start := unset, extra*) => ts_runtime_arraySearch(items, false, false, value?, start?)
ts_runtime_arrayLastIndexOf(items, value := unset, start := unset, extra*) => ts_runtime_arraySearch(items, true, false, value?, start?)

ts_runtime_arraySearch(items, reverse, includes, searched := unset, start := unset) {
    items := ts_runtime_arrayLike(items)
    length := ts_runtime_arrayLikeLength(items)
    if !length
        return includes ? false : -1.0
    position := IsSet(start) ? ts_runtime_toInteger(start) : reverse ? length - 1 : 0
    if position < 0
        position += length
    if reverse
        position := Min(position, length - 1)
    else
        position := Max(position, 0)
    searched := searched ?? ts_runtime_undefined()
    while position >= 0 && position < length {
        index := Integer(position)
        if includes || ts_runtime_arrayLikeHas(items, index) {
            value := ts_runtime_arrayLikeGet(items, index)
            if ts_runtime_strictEqual(value, searched) || (includes && ts_runtime_numberIsNaN(value) && ts_runtime_numberIsNaN(searched))
                return includes ? true : Float(position)
        }
        position += reverse ? -1 : 1
    }
    return includes ? false : -1.0
}`

export const objectEnumerableRuntime = `ts_runtime_objectEnumerable(mode, value) {
    if ts_runtime_isNullish(value)
        throw TypeError("Cannot enumerate null or undefined")
    results := []
    for key in ts_runtime_objectOwnKeys(value) {
        if ts_runtime_ownEnumerable(value, key) {
            if mode == "keys"
                results.Push(key)
            else {
                entry := ts_runtime_dynamicRead(value, key)
                results.Push(mode == "values" ? entry : [key, entry])
            }
        }
    }
    return results
}`

export const arrayReduceRuntime = `ts_runtime_arrayReduce(items, callback := unset, initial*) => ts_runtime_arrayFold(items, callback ?? ts_runtime_undefined(), false, initial*)
ts_runtime_arrayReduceRight(items, callback := unset, initial*) => ts_runtime_arrayFold(items, callback ?? ts_runtime_undefined(), true, initial*)

ts_runtime_arrayFold(items, callback, reverse, initial*) {
    items := ts_runtime_arrayLike(items)
    length := ts_runtime_arrayLikeLength(items)
    ts_runtime_requireArrayCallback(callback)
    callback := ts_runtime_bindReceiver(callback, ts_runtime_undefined())
    index := reverse ? length - 1 : 0
    step := reverse ? -1 : 1
    end := reverse ? -1 : length
    if initial.Length
        accumulated := initial[1]
    else {
        while index != end && !ts_runtime_arrayLikeHas(items, index)
            index += step
        if index == end
            throw TypeError("Reduce of empty array with no initial value")
        accumulated := ts_runtime_arrayLikeGet(items, index)
        index += step
    }
    while index != end {
        if ts_runtime_arrayLikeHas(items, index)
            accumulated := callback.Call(accumulated, ts_runtime_arrayLikeGet(items, index), Float(index), items)
        index += step
    }
    return accumulated
}`

export const arrayCallbackCheckRuntime = `ts_runtime_requireArrayCallback(callback) {
    if !IsObject(callback) || !HasMethod(callback, "Call") || HasProp(callback, "Prototype")
        throw TypeError("Expected a callable callback")
}`

export const arraySliceRuntime = `ts_runtime_arraySlice(items, start := unset, finish := unset, extra*) {
    items := ts_runtime_arrayLike(items)
    length := ts_runtime_arrayLikeLength(items)
    first := IsSet(start) ? ts_runtime_toInteger(start) : 0
    last := IsSet(finish) && finish != ts_runtime_undefined() ? ts_runtime_toInteger(finish) : length
    first := ts_runtime_relativeIndex(first, length)
    last := ts_runtime_relativeIndex(last, length)
    result := []
    ts_runtime_setArrayLength(result, Float(Max(0, last - first)))
    Loop result.Length {
        index := Integer(first) + A_Index - 1
        if ts_runtime_arrayLikeHas(items, index)
            result[A_Index] := ts_runtime_arrayLikeGet(items, index)
    }
    return result
}`
