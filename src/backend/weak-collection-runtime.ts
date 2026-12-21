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
}

class ts_runtime_JSWeakMap extends ts_runtime_WeakCollection {
    __New(source := unset, *) {
        super.__New()
        ts_runtime_fillKeyedCollection(this, source ?? ts_runtime_undefined(), "set")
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
        ts_runtime_fillKeyedCollection(this, source ?? ts_runtime_undefined(), "add")
    }

    ts_runtime_intrinsicPrototype() => ts_runtime_keyedIntrinsic("WeakSet")["prototype"]
    Add(key) => this.Store(key, true)
}`
