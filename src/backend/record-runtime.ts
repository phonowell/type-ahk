export const recordRuntime = {
  recordMap: `class ts_runtime_RecordMap extends Map {
    __New(pairs*) {
        this.Order := []
        this.Accessors := Map()
        Loop pairs.Length // 2 {
            index := A_Index * 2 - 1
            this[pairs[index]] := pairs[index + 1]
        }
    }

    __Item[key] {
        get {
            if this.Accessors.Has(key) {
                descriptor := this.Accessors[key]
                return descriptor.Get ? descriptor.Get.Call(this) : ts_runtime_undefined()
            }
            return super[key]
        }
        set {
            if this.Accessors.Has(key) {
                descriptor := this.Accessors[key]
                if !descriptor.Set
                    throw TypeError("A getter-only property cannot be assigned")
                descriptor.Set.Call(this, value)
            } else
                this.SetData(key, value)
        }
    }

    Has(key) => this.HasOwnKey(key)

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
    if record.Has(key)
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
