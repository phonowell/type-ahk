export const arrayPropertyRuntime = `class ts_runtime_ArrayPropertyState {
    __New() {
        this.Descriptors := ts_runtime_RecordData()
        this.Extensible := true
        this.LengthWritable := true
        this.SparseLength := 0
    }
}

ts_runtime_arrayProperties(items, create := false) {
    if ObjHasOwnProp(items, "ts_runtime_arrayPropertyState")
        return items.ts_runtime_arrayPropertyState
    if !create
        return false
    state := ts_runtime_ArrayPropertyState()
    items.DefineProp("ts_runtime_arrayPropertyState", {Value: state})
    return state
}

ts_runtime_arrayOwnDescriptor(items, key) {
    state := ts_runtime_arrayProperties(items)
    if Type(key) == "String" && key == "length"
        return ts_runtime_dataDescriptor(Float(ts_runtime_arraySize(items)), !state || state.LengthWritable, false, false)
    if state && state.Descriptors.HasOwnKey(key) {
        descriptor := state.Descriptors.OwnDescriptor(key)
        if descriptor.Has("get")
            return descriptor
        index := Type(key) == "String" ? ts_runtime_arrayKey(key) : 0
        if index && index <= items.Length && items.Has(index)
            descriptor["value"] := items[index]
        return descriptor
    }
    if Type(key) == "String" {
        index := ts_runtime_arrayKey(key)
        if index && index <= items.Length && items.Has(index)
            return ts_runtime_dataDescriptor(items[index])
    }
    return false
}

ts_runtime_arrayReadOwn(items, key, index, receiver) {
    state := ts_runtime_arrayProperties(items)
    if state && state.Descriptors.HasOwnKey(key) && state.Descriptors.Accessors.Has(key)
        return state.Descriptors.ReadOwn(key, receiver)
    if index && index <= items.Length && items.Has(index)
        return items[index]
    if state && state.Descriptors.HasOwnKey(key)
        return state.Descriptors.ReadOwn(key, receiver)
    return ts_runtime_undefined()
}

ts_runtime_arraySetProperty(items, key, value, receiver := unset) {
    receiver := receiver ?? items
    if ObjHasOwnProp(items, "ts_runtime_prototypeOverride")
        return ts_runtime_setOverriddenProperty(items, key, value, receiver)
    state := ts_runtime_arrayProperties(items)
    if Type(key) == "String" && key == "length" && receiver == items
        return ts_runtime_arrayResize(items, value, true)
    index := Type(key) == "String" ? ts_runtime_arrayKey(key) : 0
    existing := state && state.Descriptors.HasOwnKey(key)
    own := existing || index && index <= items.Length && items.Has(index)
    if existing && state.Descriptors.Accessors.Has(key) {
        setter := state.Descriptors.Accessors[key].Set
        if setter == ts_runtime_undefined()
            return false
        ts_runtime_callWithReceiver(setter, receiver, value)
        return true
    }
    if existing && !state.Descriptors.Attributes[key].Writable
        return false
    member := ts_runtime_memberKey(key)
    if !own && !HasProp(items, member) {
        prototype := ts_runtime_builtInPrototype("Array")
        inherited := prototype.FindOwner(key)
        if inherited {
            if Type(inherited) == "ts_runtime_Proxy"
                return inherited.TrySet(key, value, receiver)
            setter := ts_runtime_inheritedSetter(inherited, key)
            if IsObject(setter) {
                ts_runtime_dynamicInvoke(setter, receiver, value)
                return true
            }
            if !setter
                return false
        }
    }
    if receiver != items
        return ts_runtime_reflectSetOther(receiver, key, value)
    if state && !state.Extensible && !own && !ObjHasOwnProp(items, member)
        return false
    if index {
        if index > ts_runtime_arraySize(items) {
            if state && !state.LengthWritable
                return false
            ts_runtime_arrayStorageLength(items, index)
        }
        if index > items.Length && !existing
            ts_runtime_arrayProperties(items, true).Descriptors.StoreDescriptor(key, ts_runtime_dataDescriptor(value))
        else if index > items.Length
            state.Descriptors.SetData(key, value)
        else
            items[index] := value
    } else if existing
        state.Descriptors.SetData(key, value)
    else
        ts_runtime_writeClassMember(items, member, value)
    return true
}

ts_runtime_arrayDeleteProperty(items, key) {
    if Type(key) == "String" && key == "length"
        return false
    state := ts_runtime_arrayProperties(items)
    if state && state.Descriptors.HasOwnKey(key) {
        if !state.Descriptors.Attributes[key].Configurable
            return false
        state.Descriptors.Delete(key)
    }
    index := Type(key) == "String" ? ts_runtime_arrayKey(key) : 0
    if index {
        if index <= items.Length && items.Has(index)
            items.Delete(index)
    } else {
        member := ts_runtime_memberKey(key)
        if ObjHasOwnProp(items, member)
            items.DeleteProp(member)
    }
    return true
}

ts_runtime_arrayResize(items, value, assignment := false, lock := false) {
    state := ts_runtime_arrayProperties(items)
    if assignment && state && !state.LengthWritable
        return false
    length := assignment ? ts_runtime_arrayLengthNumber(value) : Integer(value)
    state := ts_runtime_arrayProperties(items)
    if state && !state.LengthWritable && length != ts_runtime_arraySize(items)
        return false
    previous := ts_runtime_arraySize(items)
    actual := length
    if state && length < previous {
        for key in state.Descriptors.Order {
            index := Type(key) == "String" ? ts_runtime_arrayKey(key) : 0
            if index > actual && !state.Descriptors.Attributes[key].Configurable
                actual := index
        }
        for key in state.Descriptors.Order.Clone() {
            index := Type(key) == "String" ? ts_runtime_arrayKey(key) : 0
            if index > actual
                state.Descriptors.Delete(key)
        }
    }
    if actual != previous
        ts_runtime_arrayStorageLength(items, actual)
    if lock
        ts_runtime_arrayProperties(items, true).LengthWritable := false
    return actual == length
}

; Keep the dense prefix and represent distant elements in the descriptor map.
ts_runtime_arrayStorageLength(items, length) {
    state := ts_runtime_arrayProperties(items)
    if length > 16777216 || state && state.SparseLength && length > items.Length {
        ts_runtime_arrayProperties(items, true).SparseLength := length
        return
    }
    if state
        state.SparseLength := 0
    items.Length := length
}

ts_runtime_arrayLengthNumber(value) {
    first := ts_runtime_toNumeric(value)
    if Type(first) != "Float"
        throw TypeError("Invalid array length type")
    length := 0.0
    if ts_runtime_numberIsFinite(first) {
        length := Mod(first < 0 ? Ceil(first) : Floor(first), 4294967296)
        if length < 0
            length += 4294967296
    }
    number := ts_runtime_toNumeric(value)
    if Type(number) != "Float"
        throw TypeError("Invalid array length type")
    if !ts_runtime_numberIsFinite(number) || length != number
        throw ts_runtime_RangeError("Invalid array length")
    return Integer(length)
}

ts_runtime_arrayDefineProperty(items, key, changes) {
    if Type(key) == "String" && key == "length" {
        if changes.Has("value") {
            changes := changes.Clone()
            changes["value"] := Float(ts_runtime_arrayLengthNumber(changes["value"]))
        }
        current := ts_runtime_arrayOwnDescriptor(items, key)
        next := ts_runtime_mergeDescriptor(current, changes, true)
        return next ? ts_runtime_arrayResize(items, next["value"], false, !next["writable"]) : false
    }
    state := ts_runtime_arrayProperties(items)
    current := ts_runtime_ownPropertyDescriptor(items, key)
    next := ts_runtime_mergeDescriptor(current, changes, !state || state.Extensible)
    if !next
        return false
    index := Type(key) == "String" ? ts_runtime_arrayKey(key) : 0
    if index > ts_runtime_arraySize(items) {
        if state && !state.LengthWritable
            return false
        ts_runtime_arrayStorageLength(items, index)
    }
    state := ts_runtime_arrayProperties(items, true)
    state.Descriptors.StoreDescriptor(key, next)
    if index && index <= items.Length
        items[index] := next.Get("value", ts_runtime_undefined())
    else {
        member := ts_runtime_memberKey(key)
        if ObjHasOwnProp(items, member)
            items.DeleteProp(member)
    }
    return true
}`
