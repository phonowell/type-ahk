export const objectEntriesRuntime = `ts_runtime_objectOwnKeys(source, symbols := false) {
    if source is ts_runtime_RecordMap
        return ts_runtime_ownRecordKeys(source, symbols)
    if source is Map {
        ordered := ts_runtime_RecordMap()
        for key in source
            ordered.SetData(key, 0)
        return ts_runtime_ownRecordKeys(ordered, symbols)
    }
    keys := []
    if source is Array {
        Loop source.Length {
            if source.Has(A_Index)
                keys.Push(String(A_Index - 1))
        }
        state := ts_runtime_arrayProperties(source)
        if state && state.SparseLength {
            for key in ts_runtime_ownRecordKeys(state.Descriptors, false) {
                if ts_runtime_arrayKey(key) > source.Length
                    keys.Push(key)
            }
        }
        keys.Push("length")
        if state {
            for key in ts_runtime_ownRecordKeys(state.Descriptors, symbols) {
                if Type(key) != "String" || !ts_runtime_arrayKey(key)
                    keys.Push(key)
            }
        }
    } else if IsObject(source) && HasProp(source, "ts_runtime_jsTypedArrayName") && ObjHasOwnProp(source, "Buffer") {
        Loop source.Count
            keys.Push(String(A_Index - 1))
    } else if source is ts_runtime_RegExpData {
        own := ts_runtime_RecordMap("lastIndex", 0)
        state := source.OwnProperties()
        if state {
            for key in state.Order
                own.SetData(key, 0)
        }
        for key in ts_runtime_classOwnKeys(source, true).Order
            own.SetData(key, 0)
        return ts_runtime_ownRecordKeys(own, symbols)
    } else if Type(source) == "String" || (source is ts_runtime_BoxedString && ObjHasOwnProp(source, "Value")) {
        text := ts_runtime_stringSource(source)
        Loop StrLen(text)
            keys.Push(String(A_Index - 1))
        keys.Push("length")
    }
    if ts_runtime_isObjectValue(source) {
        own := ts_runtime_classOwnKeys(source, true)
        if ts_runtime_classPropertyTarget(source) && (ObjHasOwnProp(source, "Prototype") ||
            ObjHasOwnProp(source, "ts_runtime_sourceConstructor") || ts_runtime_canStringifyFunction(source)) {
            ordered := ts_runtime_RecordMap()
            for key in ["length", "name"] {
                if own.HasOwnKey(key) || !(ts_runtime_sourceFunctionProperty(source, key) is Integer)
                    ordered.SetData(key, 0)
            }
            if ObjHasOwnProp(source, "Prototype") || ObjHasOwnProp(source, "ts_runtime_sourceConstructor")
                ordered.SetData("prototype", 0)
            for key in own.Order
                ordered.SetData(key, 0)
            return ts_runtime_ownRecordKeys(ordered, symbols)
        }
        for key in ["length", "name"] {
            if !(ts_runtime_sourceFunctionProperty(source, key) is Integer) && !own.HasOwnKey(key)
                keys.Push(key)
        }
        if source is ts_runtime_BoxedString {
            ordered := ts_runtime_RecordMap()
            for key in keys
                ordered.SetData(key, 0)
            for key in own.Order
                ordered.SetData(key, 0)
            return ts_runtime_ownRecordKeys(ordered, symbols)
        }
        keys.Push(ts_runtime_ownRecordKeys(own, symbols)*)
    }
    return keys
}

ts_runtime_objectGetOwnNames(source := unset, extra*) {
    return ts_runtime_objectOwnKeyKind(source ?? ts_runtime_undefined(), false)
}

ts_runtime_objectGetOwnSymbols(source := unset, extra*) {
    return ts_runtime_objectOwnKeyKind(source ?? ts_runtime_undefined(), true)
}

ts_runtime_objectOwnKeyKind(source, symbols) {
    if ts_runtime_isNullish(source)
        throw TypeError("Cannot enumerate null or undefined")
    result := []
    for key in ts_runtime_objectOwnKeys(source, symbols) {
        if IsObject(key) == symbols
            result.Push(key)
    }
    return result
}

ts_runtime_objectGetOwnDescriptors(source := unset, extra*) {
    source := source ?? ts_runtime_undefined()
    if ts_runtime_isNullish(source)
        throw TypeError("Cannot inspect the properties of null or undefined")
    result := ts_runtime_RecordMap()
    for key in ts_runtime_objectOwnKeys(source, true) {
        descriptor := ts_runtime_objectGetOwnPropertyDescriptor(source, key)
        if descriptor != ts_runtime_undefined()
            result.SetData(key, descriptor)
    }
    return result
}

ts_runtime_objectAssign(target := unset, sources*) {
    if !IsSet(target) || ts_runtime_isNullish(target)
        throw TypeError("Cannot assign to null or undefined")
    object := ts_runtime_objectConvert(target)
    for source in sources {
        if ts_runtime_isNullish(source)
            continue
        for key in ts_runtime_objectOwnKeys(source, true) {
            if !ts_runtime_ownEnumerable(source, key)
                continue
            value := ts_runtime_dynamicRead(source, key)
            if object is ts_runtime_BoxedString && ts_runtime_stringGet(object, key) != ts_runtime_undefined()
                throw TypeError("Cannot assign to a readonly String property")
            if object is ts_runtime_BoxedString
                ts_runtime_classWrite(object, ts_runtime_classKey(key), value)
            else
                ts_runtime_dynamicWrite(object, key, value)
        }
    }
    return object
}

ts_runtime_objectFromEntries(source := unset, extra*) {
    record := ts_runtime_RecordMap()
    iterator := ts_runtime_syncIterator(source ?? ts_runtime_undefined())
    Loop {
        item := iterator.Next()
        if ts_runtime_iteratorDone(item)
            return record
        try {
            entry := ts_runtime_iteratorValue(item)
            if !ts_runtime_isObjectValue(entry)
                throw TypeError("Each entry must be an object")
            key := ts_runtime_dynamicRead(entry, "0")
            value := ts_runtime_dynamicRead(entry, "1")
            record.SetData(ts_runtime_propertyKey(key), value)
        } catch Any as error {
            try iterator.Close()
            throw error
        }
    }
}

ts_runtime_groupBy(source, callback, result, keyAsProperty) {
    if ts_runtime_isNullish(source) || ts_runtime_typeOf(callback) != "function"
        throw TypeError("groupBy requires an iterable and a callable callback")
    callback := ts_runtime_bindReceiver(callback, ts_runtime_undefined())
    iterator := ts_runtime_syncIterator(source)
    index := 0.0
    Loop {
        item := iterator.Next()
        if ts_runtime_iteratorDone(item)
            return result
        try {
            if index >= 9007199254740991
                throw TypeError("Too many groupBy items")
            value := ts_runtime_iteratorValue(item)
            key := callback.Call(value, index++)
            if keyAsProperty {
                key := ts_runtime_propertyKey(key)
                if !result.HasOwnKey(key)
                    result.SetData(key, [])
                result[key].Push(value)
            } else {
                if !ts_runtime_KeyedStorage_Has(result, key)
                    ts_runtime_KeyedStorage_Store(result, key, [])
                ts_runtime_JSMap_Get(result, key).Push(value)
            }
        } catch Any as error {
            try iterator.Close()
            throw error
        }
    }
}

ts_runtime_objectGroupBy(source := unset, callback := unset, extra*) {
    groups := ts_runtime_RecordMap()
    groups.PrototypeLink := ts_runtime_null()
    return ts_runtime_groupBy(source ?? ts_runtime_undefined(), callback ?? ts_runtime_undefined(), groups, true)
}

ts_runtime_mapGroupBy(source := unset, callback := unset, extra*) {
    return ts_runtime_groupBy(source ?? ts_runtime_undefined(), callback ?? ts_runtime_undefined(), ts_runtime_JSMap(), false)
}`
