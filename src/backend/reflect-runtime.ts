export const recordIntegrityRuntime = `ts_runtime_recordIntegrity(method, value := unset, extra*) {
    value := value ?? ts_runtime_undefined()
    query := SubStr(method, 1, 2) == "is"
    if !ts_runtime_isObjectValue(value)
        return query ? method != "isExtensible" : value
    ts_runtime_requireDescriptorRecord(value)
    if method == "isExtensible"
        return value.Extensible
    if query {
        if value.Extensible
            return false
        for key in ts_runtime_ownRecordKeys(value, true) {
            descriptor := value.OwnDescriptor(key)
            if descriptor["configurable"] || method == "isFrozen" && descriptor.Get("writable", false)
                return false
        }
        return true
    }
    value.Extensible := false
    if method != "preventExtensions" {
        for key in ts_runtime_ownRecordKeys(value, true) {
            descriptor := value.OwnDescriptor(key)
            descriptor["configurable"] := false
            if method == "freeze" && descriptor.Has("writable")
                descriptor["writable"] := false
            value.StoreDescriptor(key, descriptor)
        }
    }
    return value
}`

export const reflectRuntime = `ts_runtime_reflect(method, target := unset, first := unset, second := unset, receiver := unset, extra*) {
    hasSecond := IsSet(second)
    target := target ?? ts_runtime_undefined()
    first := first ?? ts_runtime_undefined()
    second := second ?? ts_runtime_undefined()
    if method == "apply" {
        if ts_runtime_typeOf(target) != "function" || !ts_runtime_isObjectValue(second)
            throw TypeError("Reflect.apply requires a callable target and an array-like object")
        length := Max(0, Min(9007199254740991, ts_runtime_toInteger(ts_runtime_dynamicRead(second, "length"))))
        arguments := []
        Loop length
            arguments.Push(ts_runtime_dynamicRead(second, String(A_Index - 1)))
        return ts_runtime_callWithReceiver(target, first, arguments*)
    }
    ts_runtime_requireDescriptorRecord(target)
    switch method {
    case "getPrototypeOf": return ts_runtime_objectGetPrototype(target)
    case "setPrototypeOf": return ts_runtime_trySetPrototype(target, first)
    case "isExtensible": return target.Extensible
    case "preventExtensions":
        target.Extensible := false
        return true
    case "ownKeys": return ts_runtime_ownRecordKeys(target, true)
    }
    key := ts_runtime_propertyKey(first)
    switch method {
    case "get":
        owner := target.FindOwner(key)
        return owner ? owner.ReadOwn(key, hasSecond ? second : target) : ts_runtime_undefined()
    case "set":
        return target.TrySet(key, second, receiver ?? target)
    case "has": return target.Has(key)
    case "deleteProperty":
        if target.Attributes.Has(key) && !target.Attributes[key].Configurable
            return false
        return ts_runtime_recordDelete(target, key)
    case "defineProperty": return ts_runtime_tryDefineDescriptor(target, key, ts_runtime_toPropertyDescriptor(second))
    case "getOwnPropertyDescriptor": return ts_runtime_objectGetOwnPropertyDescriptor(target, key)
    }
}`
