export const constructionRuntime = `ts_runtime_constructionTargets() {
    static targets := []
    return targets
}

ts_runtime_construct(constructor, args*) {
    return ts_runtime_constructWithTarget(constructor, constructor, args*)
}

ts_runtime_isConstructor(value) {
    if !IsObject(value)
        return false
    if Type(value) == "ts_runtime_IntrinsicFunction"
        return !!value.ConstructorBody
    return value is Class || ObjHasOwnProp(value, "ts_runtime_sourceConstructor") ||
        ObjHasOwnProp(value, "ts_runtime_generatedClass")
}

ts_runtime_constructorPrototype(constructor) {
    if Type(constructor) == "ts_runtime_IntrinsicFunction"
        return constructor["prototype"]
    if ObjHasOwnProp(constructor, "ts_runtime_sourceConstructor")
        return ts_runtime_sourcePrototype(constructor)
    return HasProp(constructor, "Prototype") ? constructor.Prototype : ts_runtime_undefined()
}

ts_runtime_sourcePrototype(constructor) {
    if !ObjHasOwnProp(constructor, "ts_runtime_sourcePrototypeValue") {
        prototype := ts_runtime_RecordMap()
        prototype.StoreDescriptor("constructor", Map("value", constructor, "writable", true, "enumerable", false, "configurable", true))
        constructor.DefineProp("ts_runtime_sourcePrototypeValue", {Value: prototype})
    }
    return constructor.ts_runtime_sourcePrototypeValue
}

ts_runtime_constructWithTarget(constructor, newTarget, args*) {
    if !ts_runtime_isConstructor(constructor) || !ts_runtime_isConstructor(newTarget)
        throw TypeError("Expected a constructor")
    if ObjHasOwnProp(constructor, "ts_runtime_boundConstructor") {
        target := constructor.ts_runtime_boundConstructor
        values := constructor.ts_runtime_boundArguments.Clone()
        values.Push(args*)
        return ts_runtime_constructWithTarget(target, newTarget == constructor ? target : newTarget, values*)
    }
    source := ObjHasOwnProp(constructor, "ts_runtime_sourceConstructor")
    context := {Target: newTarget, OrdinaryPending: false}
    targets := ts_runtime_constructionTargets()
    targets.Push(context)
    try {
        if source {
            prototype := ts_runtime_constructorPrototype(newTarget)
            instance := ts_runtime_RecordMap()
            if ts_runtime_isObjectValue(prototype)
                instance.PrototypeLink := prototype
            context.OrdinaryPending := constructor.ts_runtime_sourceConstructor == 2
            result := ts_runtime_callWithReceiver(constructor, instance, args*)
            return ts_runtime_isObjectValue(result) ? result : instance
        }
        if constructor == newTarget {
            if Type(constructor) == "ts_runtime_IntrinsicFunction"
                return constructor.Construct(args*)
            return constructor.Call(args*)
        }
        return ts_runtime_constructClassWithTarget(constructor, newTarget, args*)
    }
    finally targets.Pop()
}

ts_runtime_newTarget() {
    targets := ts_runtime_constructionTargets()
    return targets.Length ? targets[targets.Length].Target : ts_runtime_undefined()
}

ts_runtime_captureFunctionNewTarget() {
    targets := ts_runtime_constructionTargets()
    if targets.Length {
        context := targets[targets.Length]
        if context.OrdinaryPending {
            context.OrdinaryPending := false
            return context.Target
        }
    }
    return ts_runtime_undefined()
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
    classValue.DefineProp("ts_runtime_generatedClass", {Value: true})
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

ts_runtime_constructClassWithTarget(constructor, newTarget, args*) {
    if !HasProp(constructor, "Prototype") || !HasProp(newTarget, "Prototype")
        throw TypeError("Incompatible constructor allocation")
    initializer := ts_runtime_classDescriptor(constructor.Prototype, "__New")
    if !initializer || !initializer.HasOwnProp("Call")
        throw TypeError("Incompatible constructor implementation")
    instance := ts_runtime_allocateClassObject(newTarget.Prototype)
    ObjSetBase(instance, newTarget.Prototype)
    result := initializer.Call.Call(instance, args*)
    return ts_runtime_isObjectValue(result) ? result : instance
}

ts_runtime_allocateClassObject(prototype) {
    if prototype == Array.Prototype || prototype is Array
        return Array()
    return Object()
}

ts_runtime_defineClassMethod(target, key, callback) {
    if target.HasOwnProp(key)
        target.DeleteProp(key)
    target.DefineProp(key, {Call: callback})
}

ts_runtime_getClassMethod(method, receiver) => method

ts_runtime_classMethodValue(owner, key, descriptor) {
    if descriptor.HasOwnProp("Get")
        return descriptor.Get.Call(owner)
    method := ts_runtime_receiverFunction(descriptor.Call)
    owner.DefineProp(key, {Get: ts_runtime_getClassMethod.Bind(method)})
    return method
}

ts_runtime_defineClassAccessor(target, key, accessor, callback) {
    descriptor := {}
    if target.HasOwnProp(key) {
        prior := target.GetOwnPropDesc(key)
        if prior.HasOwnProp("Call")
            target.DeleteProp(key)
        else {
            if prior.HasOwnProp("Get")
                descriptor.Get := prior.Get
            if prior.HasOwnProp("Set")
                descriptor.Set := prior.Set
        }
    }
    descriptor.%accessor% := callback
    target.DefineProp(key, descriptor)
}

ts_runtime_classDescriptor(owner, key) {
    if !HasProp(owner, key)
        return 0
    while IsObject(owner) {
        if ObjHasOwnProp(owner, key) {
            descriptor := owner.GetOwnPropDesc(key)
            descriptor.Owner := owner
            return descriptor
        }
        owner := ObjGetBase(owner)
    }
    return 0
}

ts_runtime_superMethod(home, receiver, key) {
    if key == "__New" && ObjGetBase(home) == Object.Prototype
        return ObjHasOwnProp(home, "ts_runtime_nullClassPrototype") ? ts_runtime_nullSuper : ts_runtime_objectSuper
    base := ObjGetBase(home)
    if !ObjHasOwnProp(base, key) {
        property := ts_runtime_superFunctionProperty(base, key)
        if !(property is Integer)
            return property
    }
    descriptor := ts_runtime_classDescriptor(base, key)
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
    base := ObjGetBase(home)
    if !ObjHasOwnProp(base, key) && !(ts_runtime_superFunctionProperty(base, key) is Integer)
        throw TypeError("Cannot assign to a read-only function property")
    descriptor := ts_runtime_classDescriptor(base, key)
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

ts_runtime_superFunctionProperty(base, member) {
    for key in ["name", "length"] {
        if ts_runtime_classKey(key) == member
            return ts_runtime_sourceFunctionProperty(base, key)
    }
    return false
}

ts_runtime_classRead(receiver, key) {
    descriptor := ts_runtime_classDescriptor(receiver, key)
    if !descriptor
        return ts_runtime_undefined()
    if descriptor.HasOwnProp("Call")
        return ts_runtime_classMethodValue(descriptor.Owner, key, descriptor)
    return receiver.%key%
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
    static names := ts_runtime_classStaticNames()
    return names
}

ts_runtime_classStringKeys() {
    static keys := ts_runtime_classKeys()
    return keys
}

ts_runtime_classKey(value) {
    static keys := ts_runtime_classStringKeys()
    static nextKey := 0
    key := ts_runtime_propertyKey(value)
    if Type(key) == "ts_runtime_SymbolValue" {
        ts_runtime_classNameTable()[key.Member] := key
        return key.Member
    }
    member := keys.Get(key, "")
    if member != ""
        return member
    member := "ts_computed_" . ++nextKey
    keys[key] := member
    ts_runtime_classNameTable()[member] := key
    return member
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
