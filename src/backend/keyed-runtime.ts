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
            ts_runtime_fillKeyedCollection(this, source, this is ts_runtime_JSMap ? "set" : "add")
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
        if (slot := lookup.Get(indexKey, false))
            slot[2] := value
        else {
            slot := [key, value]
            this.Slots.Push(slot)
            lookup[indexKey] := slot
        }
        return this
    }

    Delete(key) {
        indexKey := ts_runtime_collectionKey(key)
        if !(slot := this.Lookup.Get(indexKey, false))
            return false
        this.Lookup.Delete(indexKey)
        slot.Length := 0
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
            if slot.Length
                callback.Call(slot[2], slot[1], this)
            if generation != this.Generation {
                generation := this.Generation
                index := 0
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

    Get(key) {
        slot := this.Lookup.Get(ts_runtime_collectionKey(key), false)
        return slot ? slot[2] : ts_runtime_undefined()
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

ts_runtime_fillKeyedCollection(collection, source, method) {
    if ts_runtime_isNullish(source)
        return
    append := ts_runtime_dynamicRead(collection, method)
    if ts_runtime_typeOf(append) != "function"
        throw TypeError("The collection adder must be callable")
    iterator := ts_runtime_syncIterator(source)
    Loop {
        result := iterator.Next()
        if ts_runtime_iteratorDone(result)
            return
        value := ts_runtime_iteratorValue(result)
        try {
            if method == "set" {
                if !ts_runtime_isObjectValue(value)
                    throw TypeError("A Map entry must be an object")
                ts_runtime_dynamicInvoke(append, collection, ts_runtime_dynamicRead(value, "0"), ts_runtime_dynamicRead(value, "1"))
            } else
                ts_runtime_dynamicInvoke(append, collection, value)
        } catch Any as error {
            try iterator.Close()
            throw error
        }
    }
}

class ts_runtime_KeyedIterator {
    ts_runtime_intrinsicPrototype() => ts_runtime_iteratorPrototype(this.Collection is ts_runtime_JSMap ? "Map Iterator" : "Set Iterator")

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
            if !slot.Length
                continue
            value := this.Mode == "keys" ? slot[1] : this.Mode == "values" ? slot[2] : [slot[1], slot[2]]
            return ts_runtime_createIteratorResult(value, false)
        }
        this.Done := true
        return this.Close()
    }

    ts_runtime_iteratorNext(*) => this.Next()
    ts_runtime_symbol_iterator(*) => this

    Close(value := unset) => ts_runtime_createIteratorResult(IsSet(value) ? value : ts_runtime_undefined(), true)

    Raise(*) {
        throw TypeError("The iterator does not provide a throw method")
    }
}`
