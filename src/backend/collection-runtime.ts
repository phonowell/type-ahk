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
        throw ValueError("Invalid array length")
    items.Length := Integer(length)
    return value
}`

export const arrayFromRuntime = `ts_runtime_arrayFrom(source, mapper := unset, receiver := unset) {
    if ts_runtime_isNullish(source)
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
            throw ValueError("Invalid array length")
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

ts_runtime_arrayFind(items, callback, receiver := unset) {
    target := IsSet(receiver) ? receiver : ts_runtime_undefined()
    Loop items.Length {
        index := A_Index - 1
        value := ts_runtime_arrayAt(items, index)
        if ts_runtime_truthy(ts_runtime_callWithReceiver(callback, target, value, Float(index), items))
            return value
    }
    return ts_runtime_undefined()
}`

export const objectEnumerableRuntime = `ts_runtime_objectEnumerable(value, mode) {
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
