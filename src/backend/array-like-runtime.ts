export const arrayLikeRuntime = `ts_runtime_arrayLike(value) {
    if ts_runtime_isNullish(value)
        throw TypeError("An array method requires a receiver")
    return ts_runtime_objectConvert(value)
}

ts_runtime_arrayLikeLength(value) {
    if value is Array
        return ts_runtime_arraySize(value)
    size := ts_runtime_toInteger(ts_runtime_dynamicRead(value, "length"))
    return Integer(Max(0, Min(9007199254740991, size)))
}

ts_runtime_arrayLikeGet(value, index) {
    if value is Array && index < value.Length && value.Has(index + 1) {
        if !ObjHasOwnProp(value, "ts_runtime_arrayPropertyState")
            return value[index + 1]
        return ts_runtime_arrayReadOwn(value, String(index), index + 1, value)
    }
    if Type(value) == "Array" && index < 4294967295 && !ObjHasOwnProp(value, "ts_runtime_prototypeOverride") {
        if !ObjHasOwnProp(value, "ts_runtime_arrayPropertyState") && !ts_runtime_arrayHasIndexedPrototype()
            return ts_runtime_undefined()
        return ts_runtime_dynamicRead(value, String(index))
    }
    return ts_runtime_dynamicRead(value, String(index))
}

ts_runtime_arrayLikeHas(value, index) {
    if value is Array && index < value.Length && value.Has(index + 1)
        return true
    if Type(value) == "Array" && index < 4294967295 && !ObjHasOwnProp(value, "ts_runtime_prototypeOverride") {
        if !ObjHasOwnProp(value, "ts_runtime_arrayPropertyState") && !ts_runtime_arrayHasIndexedPrototype()
            return false
    }
    return ts_runtime_dynamicHas(String(index), value)
}

ts_runtime_arrayLikeReadPresent(value, index, &item) {
    slot := index + 1
    if value is Array && slot <= value.Length && value.Has(slot) {
        item := ObjHasOwnProp(value, "ts_runtime_arrayPropertyState")
            ? ts_runtime_arrayReadOwn(value, String(index), slot, value)
            : value[slot]
        return true
    }
    if Type(value) == "Array" && index < 4294967295 && !ObjHasOwnProp(value, "ts_runtime_prototypeOverride") {
        if !ObjHasOwnProp(value, "ts_runtime_arrayPropertyState") && !ts_runtime_arrayHasIndexedPrototype()
            return false
        prototype := ts_runtime_builtInPrototype("Array")
        key := String(index)
        state := ts_runtime_arrayProperties(value)
        if state && state.Descriptors.HasOwnKey(key) {
            item := state.Descriptors.ReadOwn(key, value)
            return true
        }
        owner := prototype.FindOwner(key)
        if !owner || Type(owner) == "ts_runtime_Proxy" && !owner.Has(key)
            return false
        item := ts_runtime_readPropertyFrom(owner, key, value)
        return true
    }
    key := String(index)
    if !ts_runtime_dynamicHas(key, value)
        return false
    item := ts_runtime_dynamicRead(value, key)
    return true
}

ts_runtime_arrayHasIndexedPrototype() {
    static prototype := ts_runtime_builtInPrototype("Array")
    static root := ts_runtime_objectPrototype()
    return prototype.ArrayIndexWritesObserved || root.ArrayIndexWritesObserved || prototype.PrototypeLink != 0
}

ts_runtime_arrayIteratorMethod(mode, receiver, *) {
    return ts_runtime_ArrayIterator(ts_runtime_arrayLike(receiver), mode)
}`

export const arrayCallbackRuntime = `ts_runtime_arrayEach(items, callback := unset, target := unset, *) {
    return ts_runtime_arrayVisit("each", items, callback?, target?)
}

ts_runtime_arrayMap(items, callback := unset, target := unset, *) {
    return ts_runtime_arrayVisit("map", items, callback?, target?)
}

ts_runtime_arrayFilter(items, callback := unset, target := unset, *) {
    return ts_runtime_arrayVisit("filter", items, callback?, target?)
}

ts_runtime_arrayVisit(mode, items, callback := unset, target := unset) {
    items := ts_runtime_arrayLike(items)
    length := ts_runtime_arrayLikeLength(items)
    ts_runtime_requireArrayCallback(callback ?? ts_runtime_undefined())
    callback := ts_runtime_bindReceiver(callback, target ?? ts_runtime_undefined())
    mapping := mode == "map"
    filtering := mode == "filter"
    result := mapping || filtering ? ts_runtime_arraySpeciesCreate(items, mapping ? length : 0, &fresh) : ts_runtime_undefined()
    direct := (mapping || filtering) && fresh && length <= 16777216
    next := 0
    plain := Type(items) == "Array"
    Loop length {
        index := A_Index - 1
        ; Every callback may truncate the source or install descriptors.
        if plain && A_Index <= items.Length && items.Has(A_Index) && !ObjHasOwnProp(items, "ts_runtime_arrayPropertyState")
            value := items[A_Index]
        else if !ts_runtime_arrayLikeReadPresent(items, index, &value)
            continue
        mapped := callback.Call(value, Float(index), items)
        if mapping {
            if direct
                result[A_Index] := mapped
            else
                ts_runtime_arrayDefineElement(result, index, mapped)
        } else if filtering && ts_runtime_truthy(mapped) {
            if direct
                result.Push(value)
            else
                ts_runtime_arrayDefineElement(result, next, value)
            next += 1
        }
    }
    return mode == "each" ? ts_runtime_undefined() : result
}`
