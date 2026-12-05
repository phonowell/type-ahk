export const keyedCollectionsRuntime = `ts_runtime_collectionKey(value) {
    switch Type(value) {
        case "String": return ":" . value
        case "Float":
            if value >= -9007199254740991 && value <= 9007199254740991
                && (numberKey := Integer(value)) == value
                return numberKey
            if value != value
                return "number:nan"
            bits := Buffer(8)
            NumPut("Double", value, bits)
            return "number:" . NumGet(bits, 0, "Int64")
        case "Integer": return "boolean:" . value
        case "ts_runtime_BigInt": return "bigint:" . value.Digits
        default: return value
    }
}

class ts_runtime_KeyedCollection {
    __New(source := unset, *) {
        this.Lookup := Map()
        this.Slots := []
        this.Generation := 0
        if IsSet(source) && !ts_runtime_isNullish(source)
            ts_runtime_fillKeyedCollection(source, ObjBindMethod(this, this is ts_runtime_JSMap ? "LoadEntry" : "Add"))
    }

    Size => Float(this.Lookup.Count)

    Has(key) => this.Lookup.Has(ts_runtime_collectionKey(key))

    Store(key, value) {
        indexKey := ts_runtime_collectionKey(key)
        if indexKey == 0 {
            key := 0.0
            if this is ts_runtime_JSSet
                value := key
        }
        lookup := this.Lookup
        slots := this.Slots
        if (slot := lookup.Get(indexKey, 0))
            slots[slot + 1] := value
        else {
            slot := slots.Length + 1
            slots.Push(key, value)
            lookup[indexKey] := slot
        }
        return this
    }

    Delete(key) {
        indexKey := ts_runtime_collectionKey(key)
        if !(slot := this.Lookup.Get(indexKey, 0))
            return false
        this.Lookup.Delete(indexKey)
        slots := this.Slots
        slots.Delete(slot)
        slots.Delete(slot + 1)
        return true
    }

    Clear() {
        this.Lookup.Clear()
        this.Slots := []
        this.Generation += 1
        return ts_runtime_undefined()
    }

    Keys() => ts_runtime_KeyedIterator(this, "keys")
    Values() => ts_runtime_KeyedIterator(this, "values")
    Entries() => ts_runtime_KeyedIterator(this, "entries")

    ForEach(callback, receiver := unset) {
        if !IsObject(callback) || !HasMethod(callback, "Call")
            throw TypeError("Collection callback must be callable")
        callback := ts_runtime_bindReceiver(callback, receiver ?? ts_runtime_undefined())
        slot := 1
        slots := this.Slots
        generation := this.Generation
        while slot < slots.Length {
            if slots.Has(slot)
                callback.Call(slots[slot + 1], slots[slot], this)
            slot += 2
            if generation != this.Generation {
                generation := this.Generation
                slots := this.Slots
                slot := 1
            }
        }
        return ts_runtime_undefined()
    }
}

class ts_runtime_JSMap extends ts_runtime_KeyedCollection {
    ts_runtime_intrinsicPrototype() {
        static prototype := ts_runtime_keyedIntrinsic("Map")["prototype"]
        return prototype
    }

    LoadEntry(entry) {
        if entry is Array {
            missing := ts_runtime_undefined()
            this.Set(entry.Has(1) ? entry[1] : missing, entry.Has(2) ? entry[2] : missing)
        } else if entry is Map
            this.Set(ts_runtime_optionalField(entry, "0"), ts_runtime_optionalField(entry, "1"))
        else
            throw TypeError("Map entries must be arrays or records")
    }

    Get(key) {
        slot := this.Lookup.Get(ts_runtime_collectionKey(key), 0)
        return slot ? this.Slots[slot + 1] : ts_runtime_undefined()
    }

    Set(key, value) => this.Store(key, value)
    ts_runtime_symbol_iterator() => this.Entries()
}

class ts_runtime_JSSet extends ts_runtime_KeyedCollection {
    ts_runtime_intrinsicPrototype() {
        static prototype := ts_runtime_keyedIntrinsic("Set")["prototype"]
        return prototype
    }

    Add(value) => this.Store(value, value)
    ts_runtime_symbol_iterator() => this.Values()
}

ts_runtime_fillKeyedCollection(source, append) {
    if Type(source) == "Array" && !HasMethod(source, "Next") {
        index := 0
        while index < source.Length
            append.Call(ts_runtime_arrayLikeGet(source, index++))
        return
    }
    iterator := ts_runtime_syncIterator(source)
    Loop {
        result := iterator.Next()
        if ts_runtime_iteratorDone(result)
            return
        item := ts_runtime_iteratorValue(result)
        try append.Call(item)
        catch Any as error {
            try iterator.Close()
            throw error
        }
    }
}

class ts_runtime_KeyedIterator {
    __New(collection, mode) {
        this.Collection := collection
        this.Mode := mode
        this.Index := 1
        this.Generation := collection.Generation
        this.Done := false
    }

    Next(*) {
        if this.Generation != this.Collection.Generation {
            this.Generation := this.Collection.Generation
            this.Index := 1
        }
        slots := this.Collection.Slots
        while !this.Done && this.Index < slots.Length {
            slot := this.Index
            this.Index += 2
            if !slots.Has(slot)
                continue
            value := this.Mode == "keys" ? slots[slot] : this.Mode == "values" ? slots[slot + 1] : [slots[slot], slots[slot + 1]]
            return Map("done", false, "value", value)
        }
        this.Done := true
        return this.Close()
    }

    Close(value := unset) => Map("done", true, "value", IsSet(value) ? value : ts_runtime_undefined())

    Raise(*) {
        throw TypeError("The iterator does not provide a throw method")
    }
}`
