export const keyedCollectionsRuntime = `ts_runtime_collectionKey(value) {
    switch Type(value) {
        case "String": return "string:" . value
        case "Float":
            if Abs(value) <= 9007199254740991 {
                numberKey := Integer(value)
                if numberKey == value
                    return numberKey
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
        this.KeysBySlot := []
        this.ValuesBySlot := []
        this.Generation := 0
    }

    Size => Float(this.Lookup.Count)

    Has(key) => this.Lookup.Has(ts_runtime_collectionKey(key))

    Store(key, value) {
        indexKey := ts_runtime_collectionKey(key)
        slot := this.Lookup.Get(indexKey, 0)
        if !slot {
            if key is Float && key == 0
                key := 0.0
            this.KeysBySlot.Push(key)
            slot := this.KeysBySlot.Length
            this.ValuesBySlot.Push(value)
            this.Lookup[indexKey] := slot
        } else
            this.ValuesBySlot[slot] := value
        return this
    }

    Delete(key) {
        indexKey := ts_runtime_collectionKey(key)
        slot := this.Lookup.Get(indexKey, 0)
        if !slot
            return false
        this.Lookup.Delete(indexKey)
        this.KeysBySlot.Delete(slot)
        this.ValuesBySlot.Delete(slot)
        return true
    }

    Clear() {
        this.Lookup.Clear()
        this.KeysBySlot := []
        this.ValuesBySlot := []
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
        while index < this.KeysBySlot.Length {
            if this.KeysBySlot.Has(++index)
                callback.Call(this.ValuesBySlot[index], this.KeysBySlot[index], this)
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
        slot := this.Lookup.Get(ts_runtime_collectionKey(key), 0)
        return slot ? this.ValuesBySlot[slot] : ts_runtime_undefined()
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
        collection := this.Collection
        while !this.Done && this.Index < collection.KeysBySlot.Length {
            index := ++this.Index
            if !collection.KeysBySlot.Has(index)
                continue
            value := this.Mode == "keys" ? collection.KeysBySlot[index]
                : this.Mode == "values" ? collection.ValuesBySlot[index]
                : [collection.KeysBySlot[index], collection.ValuesBySlot[index]]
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
