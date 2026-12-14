export const recordIntegrityRuntime = `ts_runtime_recordIntegrity(method, value := unset, extra*) {
    value := value ?? ts_runtime_undefined()
    query := SubStr(method, 1, 2) == "is"
    if !ts_runtime_isObjectValue(value)
        return query ? method != "isExtensible" : value
    proxy := Type(value) == "ts_runtime_Proxy"
    if proxy {
        extensible := query && value.Operation("isExtensible")
    } else if value is Array {
        state := ts_runtime_arrayProperties(value, !query)
        extensible := !state || state.Extensible
    } else if value is ts_runtime_RegExp {
        state := value.OwnProperties(!query)
        extensible := !state || state.Extensible
    } else if ts_runtime_classPropertyTarget(value) {
        state := ts_runtime_classPropertyState(value, !query)
        extensible := !state || state.Extensible
    } else {
        ts_runtime_requireDescriptorRecord(value)
        state := value
        extensible := state.Extensible
    }
    if method == "isExtensible"
        return extensible
    if query {
        if extensible
            return false
        for key in ts_runtime_objectOwnKeys(value, true) {
            descriptor := ts_runtime_ownPropertyDescriptor(value, key)
            if descriptor["configurable"] || method == "isFrozen" && descriptor.Get("writable", false)
                return false
        }
        return true
    }
    if proxy {
        if !value.Operation("preventExtensions")
            throw TypeError("Cannot prevent extensions on the proxy")
    } else
        state.Extensible := false
    if method != "preventExtensions" {
        for key in ts_runtime_objectOwnKeys(value, true) {
            descriptor := ts_runtime_ownPropertyDescriptor(value, key)
            changes := Map("configurable", false)
            if method == "freeze" && descriptor.Has("writable")
                changes["writable"] := false
            ts_runtime_defineOwnDescriptor(value, key, changes)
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
    if !ts_runtime_isObjectValue(target)
        throw TypeError("Reflect requires an object target")
    switch method {
    case "getOwnPropertyDescriptor": return ts_runtime_objectGetOwnPropertyDescriptor(target, first)
    case "getPrototypeOf": return ts_runtime_objectGetPrototype(target)
    case "setPrototypeOf": return ts_runtime_trySetPrototype(target, first)
    case "isExtensible": return ts_runtime_recordIntegrity("isExtensible", target)
    case "preventExtensions":
        if Type(target) == "ts_runtime_Proxy"
            return target.Operation("preventExtensions")
        ts_runtime_recordIntegrity("preventExtensions", target)
        return true
    case "ownKeys": return ts_runtime_objectOwnKeys(target, true)
    }
    key := ts_runtime_propertyKey(first)
    switch method {
    case "get":
        if target is ts_runtime_RecordMap
            return target.ReadProperty(key, hasSecond ? second : target)
        if ObjHasOwnProp(target, "ts_runtime_prototypeOverride")
            return ts_runtime_overriddenProperty(target, key, hasSecond ? second : target)
        if hasSecond && target is Array {
            descriptor := ts_runtime_ownPropertyDescriptor(target, key)
            if descriptor && descriptor.Has("get")
                return ts_runtime_arrayReadOwn(target, key, 0, second)
        }
        if hasSecond && target is ts_runtime_RegExp
            return target.ReadProperty(key, second)
        if hasSecond {
            descriptor := ts_runtime_classDescriptor(target, ts_runtime_classKey(key))
            if descriptor && descriptor.HasOwnProp("Get")
                return descriptor.Get.Call(second)
        }
        return ts_runtime_dynamicRead(target, key)
    case "set":
        if target is ts_runtime_RecordMap
            return target.TrySet(key, second, receiver ?? target)
        if target is Array
            return ts_runtime_arraySetProperty(target, key, second, receiver?)
        if target is ts_runtime_RegExp
            return target.TrySet(key, second, receiver ?? target)
        if HasProp(target, "ts_runtime_jsTypedArrayName") && ts_runtime_canonicalTypedIndex(key, &index) {
            if !IsSet(receiver) || receiver == target {
                target.Write(index, second)
                return true
            }
            return ts_runtime_validTypedIndex(target, index) ? ts_runtime_reflectSetOther(receiver, key, second) : true
        }
        if ObjHasOwnProp(target, "ts_runtime_prototypeOverride")
            return ts_runtime_setOverriddenProperty(target, key, second, receiver ?? target)
        if ts_runtime_classPropertyTarget(target)
            return ts_runtime_classTrySet(target, ts_runtime_classKey(key), second, receiver ?? target)
        return ts_runtime_reflectSetOther(receiver ?? target, key, second)
    case "has": return ts_runtime_dynamicHas(key, target)
    case "deleteProperty":
        if Type(target) == "ts_runtime_Proxy"
            return target.Operation("deleteProperty", key)
        if target is Array
            return ts_runtime_arrayDeleteProperty(target, key)
        if target is ts_runtime_RegExp
            return target.DeleteProperty(key)
        if target is ts_runtime_RecordMap && target.Attributes.Has(key) && !target.Attributes[key].Configurable
            return false
        if HasProp(target, "ts_runtime_jsTypedArrayName") && ts_runtime_canonicalTypedIndex(key, &index)
            return !ts_runtime_validTypedIndex(target, index)
        if ts_runtime_classPropertyTarget(target) {
            own := ts_runtime_ownPropertyDescriptor(target, key)
            if own && !own["configurable"]
                return false
        }
        return ts_runtime_dynamicDelete(target, key)
    case "defineProperty":
        ts_runtime_requireDescriptorTarget(target)
        return ts_runtime_tryDefineDescriptor(target, key, ts_runtime_toPropertyDescriptor(second))
    }
}`
