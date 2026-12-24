export const weakCollectionRuntime = `ts_runtime_canBeHeldWeakly(key) {
    return Type(key) == "ts_runtime_SymbolValue" ? !key.Registered : ts_runtime_isObjectValue(key)
}

class ts_runtime_WeakCollection {
    __New() {
        this.Token := Object()
    }
}

class ts_runtime_JSWeakMap extends ts_runtime_WeakCollection {
    __New(source := unset, *) {
        super.__New()
        ts_runtime_fillKeyedCollection(this, source ?? ts_runtime_undefined(), "set")
    }

    ts_runtime_intrinsicPrototype() => ts_runtime_keyedIntrinsic("WeakMap")["prototype"]
}

class ts_runtime_JSWeakSet extends ts_runtime_WeakCollection {
    __New(source := unset, *) {
        super.__New()
        ts_runtime_fillKeyedCollection(this, source ?? ts_runtime_undefined(), "add")
    }

    ts_runtime_intrinsicPrototype() => ts_runtime_keyedIntrinsic("WeakSet")["prototype"]
}

ts_runtime_WeakCollection_EntriesFor(self, key) {
    if !ts_runtime_canBeHeldWeakly(key) || !ObjHasOwnProp(key, "ts_runtime_weakEntries")
        return false
    return key.ts_runtime_weakEntries
}

ts_runtime_WeakCollection_Has(self, key) {
    entries := ts_runtime_WeakCollection_EntriesFor(self, key)
    return !!entries && entries.Has(self.Token)
}

ts_runtime_WeakCollection_Delete(self, key) {
    entries := ts_runtime_WeakCollection_EntriesFor(self, key)
    if !entries || !entries.Has(self.Token)
        return false
    entries.Delete(self.Token)
    return true
}

ts_runtime_WeakCollection_Store(self, key, value) {
    if !ts_runtime_canBeHeldWeakly(key)
        throw TypeError("Invalid weak collection key")
    if !ObjHasOwnProp(key, "ts_runtime_weakEntries")
        key.DefineProp("ts_runtime_weakEntries", {Value: Map()})
    key.ts_runtime_weakEntries[self.Token] := value
    return self
}

ts_runtime_WeakCollection_Get(self, key) {
    entries := ts_runtime_WeakCollection_EntriesFor(self, key)
    return entries ? entries.Get(self.Token, ts_runtime_undefined()) : ts_runtime_undefined()
}`
