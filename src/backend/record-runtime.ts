export const recordRuntime = {
  recordMap: `class ts_runtime_RecordMap extends Map {
    __New(pairs*) {
        this.Order := []
        this.Accessors := Map()
        this.PrototypeLink := 0
        Loop pairs.Length // 2 {
            index := A_Index * 2 - 1
            this.SetData(pairs[index], pairs[index + 1])
        }
    }

    __Item[key] {
        get {
            owner := this.FindOwner(key)
            return owner ? owner.ReadOwn(key, this) : ts_runtime_undefined()
        }
        set {
            owner := this.FindOwner(key)
            if owner && owner.Accessors.Has(key) {
                descriptor := owner.Accessors[key]
                if !descriptor.Set
                    throw TypeError("A getter-only property cannot be assigned")
                descriptor.Set.Call(this, value)
            } else
                this.SetData(key, value)
        }
    }

    GetPrototype() => this.PrototypeLink == 0 ? ts_runtime_objectPrototype() : this.PrototypeLink

    FindOwner(key) {
        owner := this
        while owner is ts_runtime_RecordMap {
            if owner.HasOwnKey(key)
                return owner
            owner := owner.GetPrototype()
        }
        return false
    }

    ReadOwn(key, receiver) {
        if this.Accessors.Has(key) {
            getter := this.Accessors[key].Get
            return getter ? getter.Call(receiver) : ts_runtime_undefined()
        }
        return super[key]
    }

    Has(key) => !!this.FindOwner(key)

    HasOwnKey(key) {
        return this.Accessors.Has(key) || super.Has(key)
    }

    SetData(key, value) {
        if !this.HasOwnKey(key)
            this.Order.Push(key)
        if this.Accessors.Has(key)
            this.Accessors.Delete(key)
        super[key] := value
    }

    SetAccessor(key, kind, callback) {
        if !this.HasOwnKey(key)
            this.Order.Push(key)
        if super.Has(key)
            super.Delete(key)
        if !this.Accessors.Has(key)
            this.Accessors[key] := {Get: 0, Set: 0}
        descriptor := this.Accessors[key]
        if kind == "get"
            descriptor.Get := callback
        else
            descriptor.Set := callback
    }

    Delete(key) {
        for index, item in this.Order {
            if item == key {
                this.Order.RemoveAt(index)
                break
            }
        }
        return this.Accessors.Has(key) ? this.Accessors.Delete(key) : super.Delete(key)
    }

    Clone() {
        clone := ts_runtime_RecordMap()
        for key in this.Order
            clone[key] := this[key]
        return clone
    }
}

ts_runtime_objectPrototype() {
    static root := ts_runtime_RecordMap()
    root.PrototypeLink := ts_runtime_null()
    return root
}`,
  recordKeys: `ts_runtime_recordKeys(record) {
    if HasProp(record, "LexicalKeys")
        return record.Order.Clone()
    indices := ""
    rest := []
    for key in record.Order {
        if IsObject(key)
            continue
        if RegExMatch(key, "^(0|[1-9][0-9]{0,9})$") && Integer(key) < 4294967295
            indices .= key . Chr(10)
        else
            rest.Push(key)
    }
    result := []
    sorted := Sort(RTrim(indices, Chr(10)), "N")
    if sorted != ""
        result.Push(StrSplit(sorted, Chr(10))*)
    result.Push(rest*)
    return result
}

ts_runtime_recordEnumeration(record) {
    keys := []
    seen := Map()
    while record is ts_runtime_RecordMap {
        for key in ts_runtime_recordKeys(record) {
            if seen.Has(key)
                continue
            seen[key] := true
            keys.Push(key)
        }
        record := record.GetPrototype()
    }
    return keys
}`,
  recordSpread: `ts_runtime_recordSpread(records*) {
    result := ts_runtime_RecordMap()
    for record in records {
        for key in record.Order
            result.SetData(key, record[key])
    }
    return result
}`,
  recordDelete: `ts_runtime_recordDelete(record, key) {
    if HasMethod(record, "HasOwnKey") ? record.HasOwnKey(key) : record.Has(key)
        record.Delete(key)
    return true
}`,
  recordHas: `ts_runtime_recordHas(key, record) {
    return record.Has(key)
}`,
  recordSpreadInto: `ts_runtime_recordSpreadInto(target, source) {
    for key in source.Order
        target.SetData(key, source[key])
    return target
}`,
  recordCall: `class ts_runtime_RecordMethod {
    __New(callback) {
        this.Method := callback
    }

    Call(args*) {
        return this.Method.Call(ts_runtime_undefined(), args*)
    }
}

ts_runtime_bindRecordCall(receiver, key, optional := false) {
    if optional && !receiver.Has(key)
        return ts_runtime_undefined()
    callback := receiver[key]
    if callback is ts_runtime_RecordMethod
        return callback.Method.Bind(receiver)
    return callback
}

ts_runtime_recordCall(receiver, key, args*) {
    return ts_runtime_bindRecordCall(receiver, key).Call(args*)
}`,
}
