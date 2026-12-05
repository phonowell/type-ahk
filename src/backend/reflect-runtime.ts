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

export const reflectRuntime = `ts_runtime_reflectIntrinsic() {
    static value := ts_runtime_newReflectIntrinsic()
    return value
}

ts_runtime_newReflectIntrinsic() {
    value := ts_runtime_RecordMap()
    methods := Map("apply", 3, "defineProperty", 3, "deleteProperty", 2, "get", 2,
        "getOwnPropertyDescriptor", 2, "getPrototypeOf", 1, "has", 2, "isExtensible", 1,
        "ownKeys", 1, "preventExtensions", 1, "set", 3, "setPrototypeOf", 2)
    for method, arity in methods
        ts_runtime_intrinsicProperty(value, method, ts_runtime_IntrinsicFunction(method, Float(arity), ts_runtime_reflect.Bind(method)), true, true)
    ts_runtime_intrinsicProperty(value, "construct", ts_runtime_IntrinsicFunction("construct", 2.0, ts_runtime_reflectConstruct), true, true)
    ts_runtime_intrinsicProperty(value, ts_runtime_wellKnownSymbol("toStringTag"), "Reflect", false, true)
    return value
}

ts_runtime_reflectConstruct(target := unset, list := unset, newTarget := unset, extra*) {
    target := target ?? ts_runtime_undefined()
    newTarget := newTarget ?? target
    if !ts_runtime_isConstructor(target) || !ts_runtime_isConstructor(newTarget)
        throw TypeError("Reflect.construct requires constructors")
    arguments := ts_runtime_argumentList(list ?? ts_runtime_undefined())
    return ts_runtime_constructWithTarget(target, newTarget, arguments*)
}

ts_runtime_reflect(method, target := unset, first := unset, second := unset, receiver := unset, extra*) {
    hasSecond := IsSet(second)
    target := target ?? ts_runtime_undefined()
    first := first ?? ts_runtime_undefined()
    second := second ?? ts_runtime_undefined()
    if method == "apply" {
        if ts_runtime_typeOf(target) != "function"
            throw TypeError("Reflect.apply requires a callable target and an array-like object")
        arguments := ts_runtime_argumentList(second)
        return ts_runtime_dynamicInvoke(target, first, arguments*)
    }
    if method == "getOwnPropertyDescriptor" {
        if !ts_runtime_isObjectValue(target)
            throw TypeError("Reflect.getOwnPropertyDescriptor requires an object")
        return ts_runtime_objectGetOwnPropertyDescriptor(target, first)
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
    }
}`
