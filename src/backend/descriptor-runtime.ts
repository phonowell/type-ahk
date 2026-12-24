export function descriptorHandlers(regexp: boolean) {
  return `ts_runtime_objectDefineProperty(record, key, attributes) {
    ts_runtime_requireDescriptorTarget(record)
    key := ts_runtime_propertyKey(key)
    ts_runtime_defineOwnDescriptor(record, key, ts_runtime_toPropertyDescriptor(attributes))
    return record
}

ts_runtime_objectGetOwnPropertyDescriptor(record, key) {
    if ts_runtime_isNullish(record)
        throw TypeError("Cannot inspect the properties of null or undefined")
    descriptor := ts_runtime_ownPropertyDescriptor(record, ts_runtime_propertyKey(key))
    return descriptor ? ts_runtime_descriptorObject(descriptor) : ts_runtime_undefined()
}

ts_runtime_descriptorObject(descriptor) {
    result := ts_runtime_RecordMap()
    for field in ["value", "writable", "get", "set", "enumerable", "configurable"] {
        if descriptor.Has(field)
            result.SetData(field, descriptor[field])
    }
    return result
}

ts_runtime_objectCreateWithDescriptors(prototype, descriptions) {
    record := ts_runtime_objectCreate(prototype)
    if descriptions == ts_runtime_undefined()
        return record
    return ts_runtime_objectDefineProperties(record, descriptions)
}

ts_runtime_objectDefineProperties(record, descriptions) {
    ts_runtime_requireDescriptorTarget(record)
    if ts_runtime_isNullish(descriptions)
        throw TypeError("Cannot convert null or undefined to a descriptor list")
    descriptions := ts_runtime_objectConvert(descriptions)
    pending := []
    for key in ts_runtime_objectOwnKeys(descriptions, true) {
        if ts_runtime_ownEnumerable(descriptions, key)
            pending.Push([key, ts_runtime_toPropertyDescriptor(ts_runtime_dynamicRead(descriptions, key))])
    }
    for item in pending
        ts_runtime_defineOwnDescriptor(record, item[1], item[2])
    return record
}

ts_runtime_requireDescriptorRecord(value) {
    if !(value is ts_runtime_RecordData)
        throw TypeError("Property descriptors require a record")
}

ts_runtime_requireDescriptorTarget(value) {
    if value is Array || value is ts_runtime_RegExpData || ts_runtime_classPropertyTarget(value)
        return
    ts_runtime_requireDescriptorRecord(value)
}

ts_runtime_toPropertyDescriptor(attributes) {
    if !ts_runtime_isObjectValue(attributes)
        throw TypeError("A property descriptor must be an object")
    descriptor := Map()
    for field in ["enumerable", "configurable", "value", "writable", "get", "set"] {
        if !ts_runtime_dynamicHas(field, attributes)
            continue
        value := ts_runtime_dynamicRead(attributes, field)
        switch field {
        case "enumerable", "configurable", "writable":
            value := ts_runtime_truthy(value)
        case "get", "set":
            if value != ts_runtime_undefined() && ts_runtime_typeOf(value) != "function"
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
        throw TypeError("Cannot define property")
}

ts_runtime_tryDefineDescriptor(record, key, changes) {
    if Type(record) == "ts_runtime_Proxy"
        return record.Operation("defineProperty", key, changes)
    if Type(record) == "ts_runtime_ModuleNamespace"
        return record.DefineProperty(key, changes)
    if record is Array
        return ts_runtime_arrayDefineProperty(record, key, changes)
${regexp ? `    if record is ts_runtime_RegExpData
        return ts_runtime_RegExpData_DefineProperty(record, key, changes)
` : ''}    if IsObject(record) && HasProp(record, "ts_runtime_jsTypedArrayName") && ts_runtime_canonicalTypedIndex(key, &index)
        return ts_runtime_defineTypedArrayIndex(record, key, changes)
    if ts_runtime_classPropertyTarget(record) {
        state := ts_runtime_classPropertyState(record)
        descriptor := ts_runtime_mergeDescriptor(ts_runtime_ownPropertyDescriptor(record, key), changes, !state || state.Extensible)
        if !descriptor
            return false
        if record is ts_runtime_StringValue && ts_runtime_stringOwn(ts_runtime_stringSource(record), key) != ts_runtime_undefined()
            return true
        if key == "prototype" && ObjHasOwnProp(record, "ts_runtime_sourceConstructor") {
            record.ts_runtime_sourcePrototypeValue := descriptor["value"]
            if !descriptor["writable"] && !ObjHasOwnProp(record, "ts_runtime_prototypeLocked")
                record.DefineProp("ts_runtime_prototypeLocked", {Value: true})
            return true
        }
        if key == "prototype" && ObjHasOwnProp(record, "Prototype")
            return true
        ts_runtime_classStoreDescriptor(record, ts_runtime_memberKey(key), descriptor)
        return true
    }
    descriptor := ts_runtime_mergeDescriptor(record.OwnDescriptor(key), changes, record.Extensible)
    if !descriptor
        return false
    record.StoreDescriptor(key, descriptor)
    return true
}

ts_runtime_mergeDescriptor(current, changes, extensible) {
    accessor := changes.Has("get") || changes.Has("set")
    data := changes.Has("value") || changes.Has("writable")
    if current {
        wasAccessor := current.Has("get")
        changesKind := accessor && !wasAccessor || data && wasAccessor
        if !current["configurable"] && !ts_runtime_validateLockedDescriptor(current, changes, changesKind, wasAccessor)
            return false
    } else {
        if !extensible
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
    return current
}

ts_runtime_reflectSetOther(receiver, key, value) {
    if !ts_runtime_isObjectValue(receiver)
        return false
    own := ts_runtime_ownPropertyDescriptor(receiver, key)
    if own && (!own.Has("value") || !own["writable"])
        return false
    if receiver is ts_runtime_RecordData || receiver is Array || receiver is ts_runtime_RegExpData ||
        ts_runtime_classPropertyTarget(receiver)
        return ts_runtime_tryDefineDescriptor(receiver, key,
            own ? Map("value", value) : ts_runtime_dataDescriptor(value))
    return false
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
}

export const descriptorRuntime = descriptorHandlers(true)
