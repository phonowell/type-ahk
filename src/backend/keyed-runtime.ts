import { mapResolvers } from '../keyed-collections.js'

export const safeIntegerKey = (value: string, key: string) =>
  `${value} >= -9007199254740991 && ${value} <= 9007199254740991 && (${key} := Integer(${value})) == ${value}`

// Slots carry [insertion serial, key, value]. Deletion retains only the serial
// until compaction. A cursor can then binary-search across any number of
// compactions or clears without retaining earlier arrays or removed objects.
export const keyedCollectionsRuntime = `ts_runtime_collectionKey(value) {
    switch Type(value) {
        case "String": return ":" . value
        case "Float":
            if ${safeIntegerKey('value', 'numberKey')}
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

class ts_runtime_KeyedStorage {
    __New() {
        this.Lookup := Map()
        this.Slots := []
        this.Generation := 0
    }

    Size => Float(this.Lookup.Count)
}

ts_runtime_KeyedStorage_Has(self, key) => self.Lookup.Has(ts_runtime_collectionKey(key))

ts_runtime_KeyedStorage_Store(self, key, value, setEntry := false) {
    static serial := 0
    indexKey := ts_runtime_collectionKey(key)
    if indexKey == 0 {
        key := 0.0
        if setEntry
            value := key
    }
    lookup := self.Lookup
    if (slot := lookup.Get(indexKey, false))
        slot[3] := value
    else {
        slot := [++serial, key, value]
        self.Slots.Push(slot)
        lookup[indexKey] := slot
    }
    return self
}

ts_runtime_KeyedStorage_Delete(self, key) {
    indexKey := ts_runtime_collectionKey(key)
    if !(slot := self.Lookup.Get(indexKey, false))
        return false
    self.Lookup.Delete(indexKey)
    slot.Length := 1
    if self.Slots.Length >= 64 && self.Slots.Length > self.Lookup.Count * 2 {
        live := []
        live.Capacity := self.Lookup.Count
        for entry in self.Slots {
            if entry.Length > 1
                live.Push(entry)
        }
        self.Slots := live
        self.Generation += 1
    }
    return true
}

ts_runtime_KeyedStorage_ResumeAfter(self, serial) {
    slots := self.Slots
    lo := 0
    hi := slots.Length
    while lo < hi {
        mid := (lo + hi + 1) // 2
        if slots[mid][1] <= serial
            lo := mid
        else
            hi := mid - 1
    }
    return lo
}

ts_runtime_KeyedStorage_Clear(self) {
    self.Lookup.Clear()
    self.Slots := []
    self.Generation += 1
    return ts_runtime_undefined()
}

class ts_runtime_KeyedCollection extends ts_runtime_KeyedStorage {
    __New(source := unset, *) {
        super.__New()
        if IsSet(source) && !ts_runtime_isNullish(source)
            ts_runtime_fillKeyedCollection(this, source, this.ts_runtime_isMap ? "set" : "add")
    }

}

ts_runtime_KeyedCollection_ForEach(self, callback, receiver := unset) {
    if !IsObject(callback) || !HasMethod(callback, "Call")
        throw TypeError("Collection callback must be callable")
    callback := ts_runtime_bindReceiver(callback, receiver ?? ts_runtime_undefined())
    index := 0
    generation := self.Generation
    while index < self.Slots.Length {
        slot := self.Slots[++index]
        if slot.Length > 1
            callback.Call(slot[3], slot[2], self)
        if generation != self.Generation {
            generation := self.Generation
            index := ts_runtime_KeyedStorage_ResumeAfter(self, slot[1])
        }
    }
    return ts_runtime_undefined()
}

class ts_runtime_JSMap extends ts_runtime_KeyedCollection {
    ts_runtime_isMap => true
${mapResolvers.map(({ key }) => `    static Original_${key} := {}`).join('\n')}

    ts_runtime_intrinsicPrototype() {
        static prototype := ts_runtime_keyedIntrinsic("Map")["prototype"]
        return prototype
    }

    ts_runtime_symbol_iterator() => ts_runtime_KeyedIterator(this, "entries")
}

class ts_runtime_JSSet extends ts_runtime_KeyedCollection {
    ts_runtime_isMap => false
    ts_runtime_intrinsicPrototype() {
        static prototype := ts_runtime_keyedIntrinsic("Set")["prototype"]
        return prototype
    }

    ts_runtime_symbol_iterator() => ts_runtime_KeyedIterator(this, "values")
}

ts_runtime_JSMap_Get(self, key) {
    slot := self.Lookup.Get(ts_runtime_collectionKey(key), false)
    return slot ? slot[3] : ts_runtime_undefined()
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
    ts_runtime_intrinsicPrototype() => ts_runtime_iteratorPrototype(this.Collection.ts_runtime_isMap ? "Map Iterator" : "Set Iterator")

    __New(collection, mode) {
        this.Collection := collection
        this.Mode := mode
        this.Index := 0
        this.Serial := 0
        this.Generation := collection.Generation
        this.Done := false
    }

    Next(*) {
        if this.Generation != this.Collection.Generation {
            this.Generation := this.Collection.Generation
            this.Index := ts_runtime_KeyedStorage_ResumeAfter(this.Collection, this.Serial)
        }
        while !this.Done && this.Index < this.Collection.Slots.Length {
            slot := this.Collection.Slots[++this.Index]
            if slot.Length == 1
                continue
            this.Serial := slot[1]
            value := this.Mode == "keys" ? slot[2] : this.Mode == "values" ? slot[3] : [slot[2], slot[3]]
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
