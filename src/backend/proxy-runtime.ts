export const proxyRuntime = `ts_runtime_proxyIntrinsic() {
    static constructor := ts_runtime_createProxyIntrinsic()
    return constructor
}

ts_runtime_createProxyIntrinsic() {
    constructor := ts_runtime_IntrinsicFunction("Proxy", 2.0, ts_runtime_proxyRequiresNew, ts_runtime_newProxy)
    revoke := ts_runtime_IntrinsicFunction("revocable", 2.0, ts_runtime_proxyRevocable)
    ts_runtime_intrinsicProperty(constructor, "revocable", revoke, true, true)
    return constructor
}

ts_runtime_proxyRequiresNew(*) {
    throw TypeError("Proxy requires new")
}

ts_runtime_newProxy(target := unset, handler := unset, *) {
    if !IsSet(target) || !IsSet(handler) || !ts_runtime_isObjectValue(target) || !ts_runtime_isObjectValue(handler)
        throw TypeError("Proxy requires an object target and handler")
    return ts_runtime_Proxy(target, handler)
}

ts_runtime_proxyRevocable(args*) {
    proxy := ts_runtime_newProxy(args*)
    revoke := ts_runtime_IntrinsicFunction("", 0.0, ts_runtime_proxyRevoke.Bind(proxy))
    return ts_runtime_RecordMap("proxy", proxy, "revoke", revoke)
}

ts_runtime_proxyRevoke(proxy, *) {
    proxy.Target := false
    proxy.Handler := false
    return ts_runtime_undefined()
}

class ts_runtime_Proxy extends ts_runtime_RecordMap {
    __New(target, handler) {
        super.__New()
        this.Target := target
        this.Handler := handler
        this.Callable := ts_runtime_typeOf(target) == "function"
        this.Constructible := ts_runtime_isConstructor(target)
    }

    ReadProperty(key, receiver) => this.Operation("get", key, receiver)
    ReadOwn(key, receiver) => this.ReadProperty(key, receiver)
    TrySet(key, value, receiver) => this.Operation("set", key, value, receiver)
    Has(key) => this.Operation("has", key)
    OwnDescriptor(key) => this.Operation("getOwnPropertyDescriptor", key)
    HasOwnKey(key) => !!this.OwnDescriptor(key)
    IsEnumerable(key) {
        descriptor := this.OwnDescriptor(key)
        return descriptor && descriptor["enumerable"]
    }
    GetPrototype() => this.Operation("getPrototypeOf")
    Call(args*) => this.Invoke(ts_runtime_undefined(), args*)
    Invoke(receiver, args*) {
        if !this.Callable
            throw TypeError("Proxy target is not callable")
        return this.Operation("apply", receiver, args)
    }
    ConstructWithTarget(newTarget, args*) {
        return this.Operation("construct", args, newTarget)
    }

    Operation(operation, args*) {
        target := this.Target
        handler := this.Handler
        if !handler
            throw TypeError("Proxy has been revoked")
        trap := ts_runtime_dynamicRead(handler, operation)
        if ts_runtime_isNullish(trap)
            return ts_runtime_proxyForward(operation, target, args*)
        if ts_runtime_typeOf(trap) != "function"
            throw TypeError("Proxy trap must be callable")
        passed := args
        if operation == "defineProperty" {
            passed := args.Clone()
            passed[2] := ts_runtime_descriptorObject(args[2])
        }
        result := ts_runtime_dynamicInvoke(trap, handler, target, passed*)
        return ts_runtime_proxyValidate(operation, target, result, args*)
    }
}

ts_runtime_proxyForward(operation, target, args*) {
    switch operation {
    case "getOwnPropertyDescriptor": return ts_runtime_ownPropertyDescriptor(target, args[1])
    case "defineProperty":
        ts_runtime_requireDescriptorTarget(target)
        return ts_runtime_tryDefineDescriptor(target, args[1], args[2])
    case "apply":
        values := args[2]
        return ts_runtime_dynamicInvoke(target, args[1], values*)
    case "construct":
        values := args[1]
        return ts_runtime_constructWithTarget(target, args[2], values*)
    default: return ts_runtime_reflect(operation, target, args*)
    }
}

ts_runtime_proxyValidate(operation, target, result, args*) {
    switch operation {
    case "apply": return result
    case "construct":
        if !ts_runtime_isObjectValue(result)
            throw TypeError("Proxy construct trap must return an object")
        return result
    case "ownKeys": return ts_runtime_proxyValidateKeys(target, result)
    case "getPrototypeOf":
        if !ts_runtime_isObjectValue(result) && result != ts_runtime_null()
            throw TypeError("Proxy prototype must be an object or null")
        if !ts_runtime_recordIntegrity("isExtensible", target) && result != ts_runtime_objectGetPrototype(target)
            throw TypeError("Proxy reported a different prototype for a nonextensible target")
        return result
    case "setPrototypeOf":
        return ts_runtime_proxyValidatePrototypeSet(target, args[1], ts_runtime_truthy(result))
    case "isExtensible", "preventExtensions":
        answer := ts_runtime_truthy(result)
        if (operation == "isExtensible" || answer) &&
            ts_runtime_recordIntegrity("isExtensible", target) != (operation == "isExtensible" && answer)
            throw TypeError("Proxy reported an inconsistent extensibility state")
        return answer
    }
    key := args[1]
    switch operation {
    case "getOwnPropertyDescriptor":
        if result != ts_runtime_undefined() && !ts_runtime_isObjectValue(result)
            throw TypeError("Proxy descriptor trap must return an object or undefined")
        current := ts_runtime_ownPropertyDescriptor(target, key)
        if result == ts_runtime_undefined() {
            ts_runtime_proxyCheckHidden(target, current, false)
            return false
        }
        extensible := ts_runtime_recordIntegrity("isExtensible", target)
        descriptor := ts_runtime_mergeDescriptor(false, ts_runtime_toPropertyDescriptor(result), true)
        ts_runtime_proxyCheckDescriptor(current, descriptor, extensible, !descriptor["configurable"])
        return descriptor
    case "get":
        ts_runtime_proxyCheckAccess(target, key, result, false)
        return result
    case "set":
        if !ts_runtime_truthy(result)
            return false
        ts_runtime_proxyCheckAccess(target, key, args[2], true)
        return true
    case "defineProperty":
        if !ts_runtime_truthy(result)
            return false
        current := ts_runtime_ownPropertyDescriptor(target, key)
        changes := args[2]
        ts_runtime_proxyCheckDescriptor(current, changes, ts_runtime_recordIntegrity("isExtensible", target),
            changes.Has("configurable") && !changes["configurable"])
        return true
    case "has", "deleteProperty":
        answer := ts_runtime_truthy(result)
        deletion := operation == "deleteProperty"
        if answer == deletion
            ts_runtime_proxyCheckHidden(target, ts_runtime_ownPropertyDescriptor(target, key), deletion)
        return answer
    }
}

ts_runtime_proxyValidatePrototypeSet(target, prototype, answer) {
    if answer && !ts_runtime_recordIntegrity("isExtensible", target) && prototype != ts_runtime_objectGetPrototype(target)
        throw TypeError("Proxy cannot change the prototype of a nonextensible target")
    return answer
}

ts_runtime_proxyCheckHidden(target, current, deletion) {
    if current && (!current["configurable"] || !ts_runtime_recordIntegrity("isExtensible", target))
        throw TypeError(deletion ? "Proxy cannot report deleting a protected property" : "Proxy cannot hide a protected property")
}

ts_runtime_proxyCheckAccess(target, key, value, writing) {
    descriptor := ts_runtime_ownPropertyDescriptor(target, key)
    if !descriptor || descriptor["configurable"]
        return
    if descriptor.Has("value") {
        if !descriptor["writable"] && !ts_runtime_sameValue(descriptor["value"], value)
            throw TypeError("Proxy reported an inconsistent value for a locked property")
        return
    }
    if descriptor[writing ? "set" : "get"] == ts_runtime_undefined() &&
        (writing || value != ts_runtime_undefined())
        throw TypeError("Proxy reported a missing accessor as present")
}

ts_runtime_proxyCheckDescriptor(current, changes, extensible, locks) {
    if !ts_runtime_mergeDescriptor(current ? current.Clone() : false, changes, extensible)
        throw TypeError("Proxy reported an incompatible descriptor")
    if locks && (!current || current["configurable"])
        throw TypeError("Proxy cannot report a new nonconfigurable property")
    if current && !current["configurable"] && current.Get("writable", false) && changes.Has("writable") && !changes["writable"]
        throw TypeError("Proxy cannot report an unlocked property as locked")
}

ts_runtime_proxyValidateKeys(target, result) {
    keys := ts_runtime_argumentList(result)
    seen := Map()
    for key in keys {
        if Type(key) != "String" && Type(key) != "ts_runtime_SymbolValue"
            throw TypeError("Proxy ownKeys entries must be strings or symbols")
        if seen.Has(key)
            throw TypeError("Proxy ownKeys returned a duplicate key")
        seen[key] := true
    }
    extensible := ts_runtime_recordIntegrity("isExtensible", target)
    targetKeys := ts_runtime_objectOwnKeys(target, true)
    for key in targetKeys {
        descriptor := ts_runtime_ownPropertyDescriptor(target, key)
        if !seen.Has(key) && (!extensible || descriptor && !descriptor["configurable"])
            throw TypeError("Proxy ownKeys hid a protected key")
    }
    if !extensible && targetKeys.Length != keys.Length
        throw TypeError("Proxy ownKeys added a key to a nonextensible target")
    return keys
}`
