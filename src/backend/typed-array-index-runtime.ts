export const typedArrayIndexRuntime = `ts_runtime_canonicalTypedIndex(key, &index) {
    if Type(key) != "String"
        return false
    if key == "-0" {
        index := -1
        return true
    }
    direct := ts_runtime_arrayKey(key)
    if direct {
        index := Float(direct - 1)
        return true
    }
    number := ts_runtime_primitiveToNumeric(key)
    if ts_runtime_numberString(number) != key
        return false
    index := number
    return true
}

ts_runtime_validTypedIndex(view, index) {
    return ts_runtime_numberIsFinite(index) && index >= 0 && index < view.Count && index == Floor(index)
}

ts_runtime_typedIndexSet(view, index, value, receiver) {
    if receiver == view {
        view.Write(index, value)
        return true
    }
    return !ts_runtime_validTypedIndex(view, index) || ts_runtime_reflectSetOther(receiver, String(Integer(index)), value)
}

ts_runtime_defineTypedArrayIndex(view, key, changes) {
    if !ts_runtime_canonicalTypedIndex(key, &index) || !ts_runtime_validTypedIndex(view, index)
        return false
    if changes.Has("get") || changes.Has("set") || !changes.Get("configurable", true) ||
        !changes.Get("enumerable", true) || !changes.Get("writable", true)
        return false
    if changes.Has("value")
        view.Write(index, changes["value"])
    return true
}`
