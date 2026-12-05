export const weakCollectionRuntime = `ts_runtime_canBeHeldWeakly(key) {
    return Type(key) == "ts_runtime_SymbolValue" ? !key.Registered : ts_runtime_isObjectValue(key)
}

class ts_runtime_WeakCollection {
    __New() {
        this.Token := Object()
    }

    EntriesFor(key) {
        if !ts_runtime_canBeHeldWeakly(key) || !ObjHasOwnProp(key, "ts_runtime_weakEntries")
            return false
        return key.ts_runtime_weakEntries
    }

    Has(key) {
        entries := this.EntriesFor(key)
        return !!entries && entries.Has(this.Token)
    }

    Delete(key) {
        entries := this.EntriesFor(key)
        if !entries || !entries.Has(this.Token)
            return false
        entries.Delete(this.Token)
        return true
    }

    Store(key, value) {
        if !ts_runtime_canBeHeldWeakly(key)
            throw TypeError("Invalid weak collection key")
        if !ObjHasOwnProp(key, "ts_runtime_weakEntries")
            key.DefineProp("ts_runtime_weakEntries", {Value: Map()})
        key.ts_runtime_weakEntries[this.Token] := value
        return this
    }

    Load(source, method) {
        if ts_runtime_isNullish(source)
            return
        append := ts_runtime_dynamicRead(this, method)
        if ts_runtime_typeOf(append) != "function"
            throw TypeError("The weak collection adder must be callable")
        iterator := ts_runtime_syncIterator(source)
        Loop {
            result := iterator.Next()
            if ts_runtime_iteratorDone(result)
                return
            value := ts_runtime_iteratorValue(result)
            try {
                if method == "set" {
                    if !ts_runtime_isObjectValue(value)
                        throw TypeError("A WeakMap entry must be an object")
                    ts_runtime_dynamicInvoke(append, this, ts_runtime_dynamicRead(value, "0"), ts_runtime_dynamicRead(value, "1"))
                } else
                    ts_runtime_dynamicInvoke(append, this, value)
            } catch Any as error {
                try iterator.Close()
                throw error
            }
        }
    }
}

class ts_runtime_JSWeakMap extends ts_runtime_WeakCollection {
    __New(source := unset, *) {
        super.__New()
        this.Load(source ?? ts_runtime_undefined(), "set")
    }

    ts_runtime_intrinsicPrototype() => ts_runtime_keyedIntrinsic("WeakMap")["prototype"]

    Get(key) {
        entries := this.EntriesFor(key)
        return entries ? entries.Get(this.Token, ts_runtime_undefined()) : ts_runtime_undefined()
    }

    Set(key, value) => this.Store(key, value)
}

class ts_runtime_JSWeakSet extends ts_runtime_WeakCollection {
    __New(source := unset, *) {
        super.__New()
        this.Load(source ?? ts_runtime_undefined(), "add")
    }

    ts_runtime_intrinsicPrototype() => ts_runtime_keyedIntrinsic("WeakSet")["prototype"]
    Add(key) => this.Store(key, true)
}`
