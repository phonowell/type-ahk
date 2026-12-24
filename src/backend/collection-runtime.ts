export const arrayFactoryRuntime = `ts_runtime_arrayCreate(items*) {
    if items.Length == 1 && Type(items[1]) == "Float" {
        values := []
        ts_runtime_setArrayLength(values, items[1])
        return values
    }
    return items
}

ts_runtime_setArrayLength(items, value) {
    if !ts_runtime_arrayResize(items, value, true)
        throw TypeError("Cannot assign to array length")
    return value
}`

export const arrayFromRuntime = `ts_runtime_arrayFrom(source := unset, mapper := unset, receiver := unset, extra*) {
    return ts_runtime_arrayFromReceiver(ts_runtime_undefined(), source?, mapper?, receiver?)
}

ts_runtime_arrayFromReceiver(constructor, source := unset, mapper := unset, receiver := unset, extra*) {
    if !IsSet(source) || ts_runtime_isNullish(source)
        throw TypeError("Array.from requires an iterable or array-like value")
    callback := IsSet(mapper) ? mapper : ts_runtime_undefined()
    if callback != ts_runtime_undefined() && ts_runtime_typeOf(callback) != "function"
        throw TypeError("Array.from mapper must be callable")
    target := IsSet(receiver) ? receiver : ts_runtime_undefined()
    factory := ts_runtime_dynamicRead(source, ts_runtime_wellKnownSymbol("iterator"))
    if !ts_runtime_isNullish(factory) {
        if ts_runtime_typeOf(factory) != "function"
            throw TypeError("Array.from iterator must be callable")
        values := ts_runtime_arrayAllocate(constructor)
        iterator := ts_runtime_ProtocolIterator(ts_runtime_iteratorResult(ts_runtime_dynamicInvoke(factory, source)))
        native := iterator.Iterator
        if Type(native) == "ts_runtime_ArrayIterator" && native.Mode == "values" && !native.Index && !native.Finished
            && iterator.Advance == ts_runtime_iteratorPrototype("Array Iterator").ts_runtime_originalNext
            && (constructor == ts_runtime_undefined() || constructor == ts_runtime_arrayIntrinsic())
            && callback == ts_runtime_undefined() && Type(native.Source) == "Array"
            && !ObjHasOwnProp(native.Source, "ts_runtime_arrayPropertyState") && !ObjHasOwnProp(native.Source, "ts_runtime_prototypeOverride") {
            input := native.Source
            ; A dense input has no observable index reads. A hole can trigger
            ; an inherited getter, which may also change the live length.
            dense := ObjGetBase(input) == Array.Prototype
            for key in ObjOwnProps(input) {
                dense := false
                break
            }
            for index, value in input {
                if !IsSet(value) {
                    dense := false
                    break
                }
            }
            if dense {
                native.Index := input.Length
                native.Finished := true
                return input.Clone()
            }
        }
        position := 0
        Loop {
            result := iterator.Next()
            if ts_runtime_iteratorDone(result)
                break
            item := ts_runtime_iteratorValue(result)
            try append(item, position)
            catch Any as error {
                try iterator.Close()
                throw error
            }
            position += 1
        }
    } else {
        source := ts_runtime_arrayLike(source)
        length := ts_runtime_arrayLikeLength(source)
        values := ts_runtime_arrayAllocate(constructor, Float(length))
        if length <= 16777216 && Type(source) == "ts_runtime_RecordMap" && constructor == ts_runtime_undefined() && callback == ts_runtime_undefined() {
            static absent := {}
            Loop length {
                item := source.Get(String(A_Index - 1), absent)
                values[A_Index] := item == absent ? ts_runtime_arrayLikeGet(source, A_Index - 1) : item
            }
        } else {
            Loop length
                append(ts_runtime_arrayLikeGet(source, A_Index - 1), A_Index - 1)
        }
        position := length
    }
    ts_runtime_dynamicWrite(values, "length", Float(position))
    return values

    append(value, index) {
        mapped := callback == ts_runtime_undefined() ? value
            : ts_runtime_callWithReceiver(callback, target, value, Float(index))
        ts_runtime_arrayDefineElement(values, index, mapped)
    }
}`

export const arrayMethodsRuntime = `ts_runtime_arrayAppend(items, values*) {
    items := ts_runtime_arrayLike(items)
    result := ts_runtime_arraySpeciesCreate(items, 0)
    values.InsertAt(1, items)
    position := 0
    for value in values {
        spread := ts_runtime_isObjectValue(value)
            ? ts_runtime_dynamicRead(value, ts_runtime_wellKnownSymbol("isConcatSpreadable")) : false
        if spread == ts_runtime_undefined()
            spread := ts_runtime_arrayIsArray(value)
        if ts_runtime_truthy(spread) {
            length := ts_runtime_arrayLikeLength(value)
            if position + length > 9007199254740991
                throw TypeError("Invalid concatenated array length")
            Loop length {
                index := A_Index - 1
                if ts_runtime_arrayLikeReadPresent(value, index, &element)
                    ts_runtime_arrayDefineElement(result, position, element)
                position += 1
            }
        } else {
            if position >= 9007199254740991
                throw TypeError("Invalid concatenated array length")
            ts_runtime_arrayDefineElement(result, position, value)
            position += 1
        }
    }
    ts_runtime_dynamicWrite(result, "length", Float(position))
    return result
}

ts_runtime_arrayFind(items, callback := unset, receiver := unset, *) {
    return ts_runtime_arrayFindAt(items, callback ?? ts_runtime_undefined(), false, false, receiver?)
}

ts_runtime_arrayPop(items, extra*) {
    items := ts_runtime_arrayLike(items)
    length := ts_runtime_arrayLikeLength(items)
    value := length ? ts_runtime_arrayLikeGet(items, length - 1) : ts_runtime_undefined()
    if length
        ts_runtime_dynamicDelete(items, String(length - 1))
    ts_runtime_dynamicWrite(items, "length", Float(Max(0, length - 1)))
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
    items := ts_runtime_arrayLike(items)
    length := ts_runtime_arrayLikeLength(items)
    delimiter := IsSet(separator) && separator != ts_runtime_undefined()
        ? ts_runtime_stringCoerce(separator) : ","
    return ts_runtime_arrayPrimitive(items, delimiter, length)
}

ts_runtime_arrayFlat(items, depth := unset, extra*) {
    items := ts_runtime_arrayLike(items)
    length := ts_runtime_arrayLikeLength(items)
    remaining := IsSet(depth) && depth != ts_runtime_undefined() ? ts_runtime_toInteger(depth) : 1
    result := ts_runtime_arraySpeciesCreate(items, 0)
    ts_runtime_arrayFlattenInto(result, items, length, remaining, 0)
    return result
}

ts_runtime_arrayFlatMap(items, callback := unset, target := unset, extra*) {
    items := ts_runtime_arrayLike(items)
    length := ts_runtime_arrayLikeLength(items)
    callback := callback ?? ts_runtime_undefined()
    ts_runtime_requireArrayCallback(callback)
    callback := ts_runtime_bindReceiver(callback, target ?? ts_runtime_undefined())
    result := ts_runtime_arraySpeciesCreate(items, 0)
    position := 0
    Loop length {
        index := A_Index - 1
        if !ts_runtime_arrayLikeHas(items, index)
            continue
        mapped := callback.Call(ts_runtime_arrayLikeGet(items, index), Float(index), items)
        if ts_runtime_arrayIsArray(mapped)
            position := ts_runtime_arrayFlattenInto(result, mapped, ts_runtime_arrayLikeLength(mapped), 0, position)
        else {
            ts_runtime_arrayDefineElement(result, position, mapped)
            position += 1
        }
    }
    return result
}

ts_runtime_arrayFlattenInto(result, items, length, depth, position) {
    Loop length {
        index := A_Index - 1
        if !ts_runtime_arrayLikeHas(items, index)
            continue
        item := ts_runtime_arrayLikeGet(items, index)
        if depth > 0 && ts_runtime_arrayIsArray(item)
            position := ts_runtime_arrayFlattenInto(result, item, ts_runtime_arrayLikeLength(item), depth - 1, position)
        else {
            if position >= 9007199254740991
                throw TypeError("Invalid flattened array length")
            ts_runtime_arrayDefineElement(result, position, item)
            position += 1
        }
    }
    return position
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
    ; Dense slots cannot invoke getters. Resume generic lookup at the first hole.
    if Type(items) == "Array" && !ObjHasOwnProp(items, "ts_runtime_arrayPropertyState")
        && !ObjHasOwnProp(items, "ts_runtime_prototypeOverride") && ObjGetBase(items) == Array.Prototype {
        ; Native enumeration avoids two slot lookups per element. A string
        ; inequality rejects a candidate cheaply, while equality still needs
        ; the complete UTF-16 comparison for embedded NULs.
        if !reverse && position == 0 && searched is Float && searched == searched && items.Length == length {
            position := length
            for slot, value in items {
                if !IsSet(value) {
                    position := slot - 1
                    break
                }
                if value is Float && value == searched
                    return includes ? true : Float(slot - 1)
            }
        } else if !reverse && position == 0 && searched is String {
            for slot, value in items {
                if slot > length
                    return includes ? false : -1.0
                if !IsSet(value)
                    break
                if value is String && value == searched && ts_runtime_strictEqual(value, searched)
                    return includes ? true : Float(slot - 1)
                position := slot
            }
        }
        while position >= 0 && position < length && items.Has(Integer(position) + 1) {
            value := items[Integer(position) + 1]
            if searched is Float && value is Float {
                if searched == value || (includes && searched != searched && value != value)
                    return includes ? true : Float(position)
            } else if ts_runtime_strictEqual(value, searched)
                return includes ? true : Float(position)
            position += reverse ? -1 : 1
        }
    }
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
        while index != end && !ts_runtime_arrayLikeReadPresent(items, index, &accumulated)
            index += step
        if index == end
            throw TypeError("Reduce of empty array with no initial value")
        index += step
    }
    while index != end {
        if ts_runtime_arrayLikeReadPresent(items, index, &value)
            accumulated := callback.Call(accumulated, value, Float(index), items)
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
    count := Max(0, last - first)
    constructor := ts_runtime_arrayIsArray(items) ? ts_runtime_arraySpeciesConstructor(items, &fresh) : 0
    ; Check after species resolution. Argument conversions and the constructor
    ; can change the source, its prototype and its length.
    if constructor && fresh && Type(items) == "Array" && !ObjOwnPropCount(items) && !ts_runtime_arrayHasIndexedPrototype()
        && first + count <= items.Length && count <= 16777216 {
        if first == 0 && count == items.Length
            return items.Clone()
        result := ts_runtime_arrayCreate(Float(count))
        base := Integer(first)
        Loop count {
            if items.Has(base + A_Index)
                result[A_Index] := items[base + A_Index]
        }
        return result
    }
    result := constructor ? ts_runtime_construct(constructor, Float(count)) : ts_runtime_arrayCreate(Float(count))
    Loop count {
        index := Integer(first) + A_Index - 1
        if ts_runtime_arrayLikeReadPresent(items, index, &value)
            ts_runtime_arrayDefineElement(result, A_Index - 1, value)
    }
    ts_runtime_dynamicWrite(result, "length", Float(count))
    return result
}`
