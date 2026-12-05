export const descriptorRuntime = `ts_runtime_objectDefineProperty(record, key, attributes) {
    ts_runtime_requireDescriptorRecord(record)
    key := ts_runtime_propertyKey(key)
    ts_runtime_defineOwnDescriptor(record, key, ts_runtime_toPropertyDescriptor(attributes))
    return record
}

ts_runtime_objectGetOwnPropertyDescriptor(record, key) {
    if ts_runtime_isNullish(record)
        throw TypeError("Cannot inspect the properties of null or undefined")
    descriptor := ts_runtime_ownPropertyDescriptor(record, ts_runtime_propertyKey(key))
    if !descriptor
        return ts_runtime_undefined()
    result := ts_runtime_RecordMap()
    for field, value in descriptor
        result.SetData(field, value)
    return result
}

ts_runtime_objectCreateWithDescriptors(prototype, descriptions) {
    record := ts_runtime_objectCreate(prototype)
    if descriptions == ts_runtime_undefined()
        return record
    return ts_runtime_objectDefineProperties(record, descriptions)
}

ts_runtime_objectDefineProperties(record, descriptions) {
    ts_runtime_requireDescriptorRecord(record)
    ts_runtime_requireDescriptorRecord(descriptions)
    pending := []
    for key in ts_runtime_ownRecordKeys(descriptions, true) {
        if descriptions.HasOwnKey(key) && descriptions.IsEnumerable(key)
            pending.Push([key, ts_runtime_toPropertyDescriptor(descriptions[key])])
    }
    for item in pending
        ts_runtime_defineOwnDescriptor(record, item[1], item[2])
    return record
}

ts_runtime_requireDescriptorRecord(value) {
    if !(value is ts_runtime_RecordMap) || HasProp(value, "LexicalKeys")
        throw TypeError("Property descriptors require an ordinary record")
}

ts_runtime_toPropertyDescriptor(attributes) {
    ts_runtime_requireDescriptorRecord(attributes)
    descriptor := Map()
    for field in ["enumerable", "configurable", "value", "writable", "get", "set"] {
        if !attributes.Has(field)
            continue
        value := attributes[field]
        switch field {
        case "enumerable", "configurable", "writable":
            value := ts_runtime_truthy(value)
        case "get", "set":
            if value != ts_runtime_undefined() && (!IsObject(value) || !HasMethod(value, "Call") || value is Class)
                throw TypeError("An accessor must be callable or undefined")
        }
        descriptor[field] := value
    }
    if (descriptor.Has("get") || descriptor.Has("set")) && (descriptor.Has("value") || descriptor.Has("writable"))
        throw TypeError("A property cannot combine data and accessor attributes")
    return descriptor
}

ts_runtime_defineOwnDescriptor(record, key, changes) {
    if !ts_runtime_tryDefineDescriptor(record, key, changes)
        throw TypeError("Cannot define record property")
}

ts_runtime_tryDefineDescriptor(record, key, changes) {
    current := record.OwnDescriptor(key)
    accessor := changes.Has("get") || changes.Has("set")
    data := changes.Has("value") || changes.Has("writable")
    if current {
        wasAccessor := current.Has("get")
        changesKind := accessor && !wasAccessor || data && wasAccessor
        if !current["configurable"] && !ts_runtime_validateLockedDescriptor(current, changes, changesKind, wasAccessor)
            return false
    } else {
        if !record.Extensible
            return false
        changesKind := false
    }
    if !current || changesKind {
        enumerable := current ? current["enumerable"] : false
        configurable := current ? current["configurable"] : false
        current := accessor ? Map("get", ts_runtime_undefined(), "set", ts_runtime_undefined())
            : Map("value", ts_runtime_undefined(), "writable", false)
        current["enumerable"] := enumerable
        current["configurable"] := configurable
    }
    for field, value in changes
        current[field] := value
    record.StoreDescriptor(key, current)
    return true
}

ts_runtime_validateLockedDescriptor(current, changes, changesKind, accessor) {
    if changesKind || changes.Has("configurable") && changes["configurable"] ||
        changes.Has("enumerable") && changes["enumerable"] != current["enumerable"]
        return false
    if accessor {
        for field in ["get", "set"] {
            if changes.Has(field) && !ts_runtime_sameValue(changes[field], current[field])
                return false
        }
    } else if !current["writable"] {
        if changes.Has("writable") && changes["writable"] ||
            changes.Has("value") && !ts_runtime_sameValue(changes["value"], current["value"])
            return false
    }
    return true
}`
