export const constructionRuntime = `ts_runtime_constructionTargets() {
    static targets := []
    return targets
}

ts_runtime_construct(constructor, args*) {
    targets := ts_runtime_constructionTargets()
    targets.Push(constructor)
    try {
        if Type(constructor) == "ts_runtime_IntrinsicFunction"
            return constructor.Construct(args*)
        return constructor.Call(args*)
    }
    finally targets.Pop()
}

ts_runtime_newTarget() {
    targets := ts_runtime_constructionTargets()
    return targets.Length ? targets[targets.Length] : ts_runtime_undefined()
}`

export const classRuntime = `ts_runtime_createClass(base, nullPrototype := false, nameKey := "", className := "") {
    if base == ts_runtime_null() {
        base := Object
        nullPrototype := true
    }
    if !IsObject(base) || !HasMethod(base, "Call") || !HasProp(base, "Prototype") || !IsObject(base.Prototype)
        throw TypeError("The superclass is not a constructor")
    classValue := Object()
    prototype := ts_runtime_allocateClassObject(base.Prototype)
    ObjSetBase(classValue, base)
    ObjSetBase(prototype, base.Prototype)
    if nullPrototype
        prototype.DefineProp("ts_runtime_nullClassPrototype", {Value: true})
    classValue.DefineProp("Prototype", {Value: prototype})
    classValue.DefineProp("Call", {Call: ts_runtime_constructClass})
    if nameKey != ""
        classValue.DefineProp(nameKey, {Get: ts_runtime_className.Bind(className)})
    return classValue
}

ts_runtime_className(value, *) => value

ts_runtime_constructClass(classValue, args*) {
    instance := ts_runtime_allocateClassObject(classValue.Prototype)
    ObjSetBase(instance, classValue.Prototype)
    instance.__New(args*)
    return instance
}

ts_runtime_allocateClassObject(prototype) {
    if prototype == Array.Prototype || prototype is Array
        return Array()
    return Object()
}

ts_runtime_defineClassMethod(target, key, callback) {
    target.DefineProp(key, {Call: callback})
}

ts_runtime_defineClassAccessor(target, key, accessor, callback) {
    descriptor := {}
    if target.HasOwnProp(key) {
        prior := target.GetOwnPropDesc(key)
        if prior.HasOwnProp("Get")
            descriptor.Get := prior.Get
        if prior.HasOwnProp("Set")
            descriptor.Set := prior.Set
    }
    descriptor.%accessor% := callback
    target.DefineProp(key, descriptor)
}

ts_runtime_classDescriptor(owner, key) {
    if !HasProp(owner, key)
        return 0
    while IsObject(owner) {
        if ObjHasOwnProp(owner, key)
            return owner.GetOwnPropDesc(key)
        owner := ObjGetBase(owner)
    }
    return 0
}

ts_runtime_superMethod(home, receiver, key) {
    if key == "__New" && ObjGetBase(home) == Object.Prototype
        return ObjHasOwnProp(home, "ts_runtime_nullClassPrototype") ? ts_runtime_nullSuper : ts_runtime_objectSuper
    descriptor := ts_runtime_classDescriptor(ObjGetBase(home), key)
    if descriptor {
        if descriptor.HasOwnProp("Call")
            return descriptor.Call.Bind(receiver)
        if descriptor.HasOwnProp("Get")
            return descriptor.Get.Call(receiver)
        if descriptor.HasOwnProp("Value")
            return descriptor.Value
    }
    return ts_runtime_undefined()
}

ts_runtime_nullSuper(*) {
    throw TypeError("The superclass is not a constructor")
}

ts_runtime_objectSuper(*) {
}

ts_runtime_invokeSuper(home, receiver, initialized, args*) {
    target := receiver
    if initialized {
        target := ts_runtime_allocateClassObject(ObjGetBase(receiver))
        ObjSetBase(target, ObjGetBase(receiver))
    }
    ts_runtime_superMethod(home, target, "__New").Call(args*)
    if initialized
        throw UnsetError("The derived constructor already initialized this")
}

ts_runtime_superWrite(home, receiver, key, value) {
    descriptor := ts_runtime_classDescriptor(ObjGetBase(home), key)
    if descriptor {
        if descriptor.HasOwnProp("Set") {
            descriptor.Set.Call(receiver, value)
            return value
        }
        if descriptor.HasOwnProp("Get")
            throw TypeError("The base property has no setter")
    }
    if receiver.HasOwnProp(key) {
        own := receiver.GetOwnPropDesc(key)
        if own.HasOwnProp("Get") || own.HasOwnProp("Set")
            throw TypeError("The receiver has an accessor for the base property")
    }
    receiver.DefineProp(key, {Value: value})
    return value
}

ts_runtime_classRead(receiver, key) {
    return HasProp(receiver, key) ? receiver.%key% : ts_runtime_undefined()
}

ts_runtime_classCallTarget(receiver, key) {
    descriptor := ts_runtime_classDescriptor(receiver, key)
    if descriptor && descriptor.HasOwnProp("Call")
        return descriptor.Call.Bind(receiver)
    return ts_runtime_classRead(receiver, key)
}`

export const functionClassBaseRuntime = `ts_runtime_functionClassBase(callback, nameKey, functionName) {
    base := ts_runtime_createClass(Object, false, nameKey, functionName)
    ts_runtime_defineClassMethod(base.Prototype, "__New", ts_runtime_initializeFunctionBase.Bind(callback))
    return base
}

ts_runtime_initializeFunctionBase(callback, receiver, args*) {
    ts_runtime_callWithReceiver(callback, receiver, args*)
}`

export const classKeyRuntime = `ts_runtime_classNameTable() {
    static names := Map()
    return names
}

ts_runtime_classKey(value) {
    static keys := ts_runtime_classKeys()
    static nextKey := 0
    key := ts_runtime_propertyKey(value)
    if Type(key) == "ts_runtime_SymbolValue" {
        ts_runtime_classNameTable()[key.Member] := key
        return key.Member
    }
    if !keys.Has(key) {
        keys[key] := "ts_computed_" . ++nextKey
        ts_runtime_classNameTable()[keys[key]] := key
    }
    return keys[key]
}

ts_runtime_classWrite(receiver, key, value) {
    receiver.%key% := value
    if ObjHasOwnProp(receiver, key)
        ts_runtime_trackClassField(receiver, key)
    return value
}`

export const privateMemberRuntime = `ts_runtime_privateInstall(receiver, owner, key) {
    if !receiver.HasOwnProp("ts_runtime_privateElements")
        receiver.DefineProp("ts_runtime_privateElements", {Value: Map()})
    receiver.ts_runtime_privateElements[key] := owner
}

ts_runtime_privateField(receiver, owner, key, value) {
    receiver.DefineProp(key, {Value: value})
    ts_runtime_privateInstall(receiver, owner, key)
}

ts_runtime_privateHas(receiver, owner, key) {
    if !IsObject(receiver) || ts_runtime_isNullish(receiver) || Type(receiver) == "ts_runtime_BigInt"
        throw TypeError("Private membership requires an object")
    if !receiver.HasOwnProp("ts_runtime_privateElements")
        return false
    installed := receiver.ts_runtime_privateElements
    return installed.Has(key) && installed[key] == owner
}

ts_runtime_privateReceiver(receiver, owner, key) {
    if !ts_runtime_privateHas(receiver, owner, key)
        throw TypeError("Receiver does not have the private member")
    return receiver
}

ts_runtime_privateWrite(receiver, owner, key, value) {
    target := ts_runtime_privateReceiver(receiver, owner, key)
    target.%key% := value
    return value
}`
