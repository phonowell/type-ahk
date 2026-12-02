export const recordRuntime = {
  recordMap: `class ts_runtime_RecordMap extends Map {
    __New(pairs*) {
        this.Order := []
        Loop pairs.Length // 2 {
            index := A_Index * 2 - 1
            this[pairs[index]] := pairs[index + 1]
        }
    }

    __Item[key] {
        get => super[key]
        set {
            if !this.Has(key)
                this.Order.Push(key)
            super[key] := value
        }
    }

    Delete(key) {
        for index, item in this.Order {
            if item == key {
                this.Order.RemoveAt(index)
                break
            }
        }
        return super.Delete(key)
    }

    Clone() {
        clone := ts_runtime_RecordMap()
        for key in this.Order
            clone[key] := this[key]
        return clone
    }
}`,
  recordKeys: `ts_runtime_recordKeys(record) {
    indices := ""
    rest := []
    for key in record.Order {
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
            result[key] := record[key]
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
}
