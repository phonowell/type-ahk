export const keyedCollectionsRuntime = `ts_runtime_collectionKey(value) {
    switch Type(value) {
        case "String": return "string:" . value
        case "Float":
            if Abs(value) <= 9007199254740991 {
                integer := Integer(value)
                if integer == value
                    return integer
            }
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
    __New() {
        this.Lookup := Map()
        this.Lookup.CaseSense := "On"
        this.Slots := []
        this.Generation := 0
    }

    Size => Float(this.Lookup.Count)

    Has(key) => this.Lookup.Has(ts_runtime_collectionKey(key))

    Store(key, value) {
        indexKey := ts_runtime_collectionKey(key)
        if this.Lookup.Has(indexKey)
            this.Slots[this.Lookup[indexKey]].Value := value
        else {
            if Type(key) == "Float" && key == 0
                key := Float(0)
            this.Slots.Push({Key: key, Value: value})
            this.Lookup[indexKey] := this.Slots.Length
        }
        return this
    }

    Delete(key) {
        indexKey := ts_runtime_collectionKey(key)
        if !this.Lookup.Has(indexKey)
            return false
        this.Slots[this.Lookup.Delete(indexKey)] := false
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
        index := 0
        generation := this.Generation
        while index < this.Slots.Length {
            slot := this.Slots[++index]
            if slot
                callback.Call(slot.Value, slot.Key, this)
            if generation != this.Generation {
                generation := this.Generation
                index := 0
            }
        }
        return ts_runtime_undefined()
    }
}

class ts_runtime_JSMap extends ts_runtime_KeyedCollection {
    __New(source := unset) {
        super.__New()
        if IsSet(source) && !ts_runtime_isNullish(source)
            ts_runtime_fillKeyedCollection(source, ObjBindMethod(this, "LoadEntry"))
    }

    LoadEntry(entry) {
        if entry is Array
            this.Set(ts_runtime_arrayAt(entry, 0), ts_runtime_arrayAt(entry, 1))
        else if entry is Map
            this.Set(ts_runtime_optionalField(entry, "0"), ts_runtime_optionalField(entry, "1"))
        else
            throw TypeError("Map entries must be arrays or records")
    }

    Get(key) {
        indexKey := ts_runtime_collectionKey(key)
        return this.Lookup.Has(indexKey) ? this.Slots[this.Lookup[indexKey]].Value : ts_runtime_undefined()
    }

    Set(key, value) => this.Store(key, value)
    ts_runtime_symbol_iterator() => this.Entries()
}

class ts_runtime_JSSet extends ts_runtime_KeyedCollection {
    __New(source := unset) {
        super.__New()
        if IsSet(source) && !ts_runtime_isNullish(source)
            ts_runtime_fillKeyedCollection(source, ObjBindMethod(this, "Add"))
    }

    Add(value) {
        if Type(value) == "Float" && value == 0
            value := Float(0)
        return this.Store(value, value)
    }

    ts_runtime_symbol_iterator() => this.Values()
}

ts_runtime_fillKeyedCollection(source, append) {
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
        this.Index := 0
        this.Generation := collection.Generation
        this.Done := false
    }

    Next(*) {
        if this.Generation != this.Collection.Generation {
            this.Generation := this.Collection.Generation
            this.Index := 0
        }
        while !this.Done && this.Index < this.Collection.Slots.Length {
            slot := this.Collection.Slots[++this.Index]
            if !slot
                continue
            value := this.Mode == "keys" ? slot.Key : this.Mode == "values" ? slot.Value : [slot.Key, slot.Value]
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
