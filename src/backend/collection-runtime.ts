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
    } else if source is Map {
        length := ts_runtime_toNumeric(ts_runtime_optionalField(source, "length"))
        if Type(length) != "Float"
            throw TypeError("Array.from length cannot be a BigInt")
        if length > 4294967295
            throw ts_runtime_RangeError("Invalid array length")
        if length > 0
            Loop Floor(length)
                append(ts_runtime_optionalField(source, String(A_Index - 1)))
    } else if ts_runtime_isObjectValue(source)
        throw TypeError("Array.from array-like objects must be records")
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

ts_runtime_arrayFind(items, callback := unset, receiver := unset, extra*) {
    if !(items is Array) || !IsSet(callback) || !IsObject(callback) ||
        !HasMethod(callback, "Call") || HasProp(callback, "Prototype")
        throw TypeError("Array.find requires an array and callable predicate")
    callback := ts_runtime_bindReceiver(callback, receiver ?? ts_runtime_undefined())
    Loop items.Length {
        index := A_Index - 1
        value := ts_runtime_arrayAt(items, index)
        if ts_runtime_truthy(callback.Call(value, Float(index), items))
            return value
    }
    return ts_runtime_undefined()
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
    if !(items is Array)
        throw TypeError("Array.at requires an array receiver")
    length := items.Length
    position := IsSet(index) ? ts_runtime_toInteger(index) : 0
    if position < 0
        position += length
    return position >= 0 && position < length ? ts_runtime_arrayAt(items, position) : ts_runtime_undefined()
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
    if !(items is Array)
        throw TypeError("Array.flat requires an array receiver")
    length := items.Length
    remaining := IsSet(depth) && depth != ts_runtime_undefined() ? ts_runtime_toInteger(depth) : 1
    result := []
    ts_runtime_arrayFlattenInto(result, items, length, remaining)
    return result
}

ts_runtime_arrayFlatMap(items, callback, target := unset, extra*) {
    ts_runtime_requireArrayCallback(items, callback)
    callback := ts_runtime_bindReceiver(callback, target ?? ts_runtime_undefined())
    result := []
    Loop items.Length {
        if !items.Has(A_Index)
            continue
        mapped := callback.Call(items[A_Index], Float(A_Index - 1), items)
        if mapped is Array
            ts_runtime_arrayFlattenInto(result, mapped, mapped.Length, 0)
        else
            result.Push(mapped)
    }
    return result
}

ts_runtime_arrayFlattenInto(result, items, length, depth) {
    Loop length {
        if !items.Has(A_Index)
            continue
        item := items[A_Index]
        if depth > 0 && item is Array
            ts_runtime_arrayFlattenInto(result, item, item.Length, depth - 1)
        else
            result.Push(item)
    }
}

ts_runtime_arraySome(items, callback, target := unset, extra*) => ts_runtime_arrayQuantify(items, callback, false, target?)
ts_runtime_arrayEvery(items, callback, target := unset, extra*) => ts_runtime_arrayQuantify(items, callback, true, target?)

ts_runtime_arrayQuantify(items, callback, every, target := unset) {
    ts_runtime_requireArrayCallback(items, callback)
    callback := ts_runtime_bindReceiver(callback, target ?? ts_runtime_undefined())
    Loop items.Length {
        if items.Has(A_Index) {
            matches := ts_runtime_truthy(callback.Call(items[A_Index], Float(A_Index - 1), items))
            if matches != every
                return !every
        }
    }
    return every
}

ts_runtime_arrayFindIndex(items, callback, target := unset, extra*) => ts_runtime_arrayFindAt(items, callback, false, true, target?)
ts_runtime_arrayFindLast(items, callback, target := unset, extra*) => ts_runtime_arrayFindAt(items, callback, true, false, target?)
ts_runtime_arrayFindLastIndex(items, callback, target := unset, extra*) => ts_runtime_arrayFindAt(items, callback, true, true, target?)

ts_runtime_arrayFindAt(items, callback, reverse, indexResult, target := unset) {
    ts_runtime_requireArrayCallback(items, callback)
    callback := ts_runtime_bindReceiver(callback, target ?? ts_runtime_undefined())
    length := items.Length
    Loop length {
        index := reverse ? length - A_Index : A_Index - 1
        value := ts_runtime_arrayAt(items, index)
        if ts_runtime_truthy(callback.Call(value, Float(index), items))
            return indexResult ? Float(index) : value
    }
    return indexResult ? -1.0 : ts_runtime_undefined()
}

ts_runtime_arrayIncludes(items, value := unset, start := unset, extra*) => ts_runtime_arraySearch(items, false, true, value?, start?)
ts_runtime_arrayIndexOf(items, value := unset, start := unset, extra*) => ts_runtime_arraySearch(items, false, false, value?, start?)
ts_runtime_arrayLastIndexOf(items, value := unset, start := unset, extra*) => ts_runtime_arraySearch(items, true, false, value?, start?)

ts_runtime_arraySearch(items, reverse, includes, searched := unset, start := unset) {
    if !(items is Array)
        throw TypeError("Expected an array receiver")
    length := items.Length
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
        if includes || items.Has(position + 1) {
            value := ts_runtime_arrayAt(items, position)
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
    if value is ts_runtime_RecordMap {
        for key in ts_runtime_recordKeys(value) {
            if value.HasOwnKey(key) && value.IsEnumerable(key)
                results.Push(mode == "keys" ? key : mode == "values" ? value[key] : [key, value[key]])
        }
    } else if value is Array {
        Loop value.Length {
            if value.Has(A_Index) {
                key := String(A_Index - 1)
                results.Push(mode == "keys" ? key : mode == "values" ? value[A_Index] : [key, value[A_Index]])
            }
        }
    } else if Type(value) == "String" {
        Loop StrLen(value) {
            key := String(A_Index - 1)
            results.Push(mode == "keys" ? key : mode == "values" ? SubStr(value, A_Index, 1) : [key, SubStr(value, A_Index, 1)])
        }
    } else if ts_runtime_isObjectValue(value) && !HasMethod(value, "Call")
        throw TypeError("Object enumeration requires a record, array, or primitive")
    return results
}`

export const arrayReduceRuntime = `ts_runtime_arrayReduce(items, callback, initial*) => ts_runtime_arrayFold(items, callback, false, initial*)
ts_runtime_arrayReduceRight(items, callback, initial*) => ts_runtime_arrayFold(items, callback, true, initial*)

ts_runtime_arrayFold(items, callback, reverse, initial*) {
    ts_runtime_requireArrayCallback(items, callback)
    callback := ts_runtime_bindReceiver(callback, ts_runtime_undefined())
    length := items.Length
    index := reverse ? length : 1
    step := reverse ? -1 : 1
    end := reverse ? 0 : length + 1
    if initial.Length
        accumulated := initial[1]
    else {
        while index != end && !items.Has(index)
            index += step
        if index == end
            throw TypeError("Reduce of empty array with no initial value")
        accumulated := items[index]
        index += step
    }
    while index != end {
        if items.Has(index)
            accumulated := callback.Call(accumulated, items[index], Float(index - 1), items)
        index += step
    }
    return accumulated
}`

export const arrayCallbackCheckRuntime = `ts_runtime_requireArrayCallback(items, callback) {
    if !(items is Array) || !IsObject(callback) || !HasMethod(callback, "Call") || HasProp(callback, "Prototype")
        throw TypeError("Expected an array and a callable callback")
}`

export const arraySliceRuntime = `ts_runtime_arraySlice(items, start := unset, finish := unset, extra*) {
    if !(items is Array)
        throw TypeError("Array.slice requires an array receiver")
    length := items.Length
    first := IsSet(start) ? ts_runtime_toInteger(start) : 0
    last := IsSet(finish) && finish != ts_runtime_undefined() ? ts_runtime_toInteger(finish) : length
    first := ts_runtime_relativeIndex(first, length)
    last := ts_runtime_relativeIndex(last, length)
    result := []
    result.Length := Max(0, last - first)
    Loop result.Length {
        index := first + A_Index
        if items.Has(index)
            result[A_Index] := items[index]
    }
    return result
}`
