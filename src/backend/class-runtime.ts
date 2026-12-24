export const constructionRuntime = `ts_runtime_constructionTargets() {
    static targets := []
    return targets
}

ts_runtime_speciesConstructor(receiver, defaultConstructor) {
    constructor := ts_runtime_dynamicRead(receiver, "constructor")
    if constructor == ts_runtime_undefined()
        return defaultConstructor
    if !ts_runtime_isObjectValue(constructor)
        throw TypeError("Constructor property must be an object")
    species := ts_runtime_dynamicRead(constructor, ts_runtime_wellKnownSymbol("species"))
    if ts_runtime_isNullish(species)
        return defaultConstructor
    if !ts_runtime_isConstructor(species)
        throw TypeError("Symbol.species must be a constructor")
    return species
}

ts_runtime_construct(constructor, args*) {
    return ts_runtime_constructWithTarget(constructor, constructor, args*)
}

ts_runtime_isConstructor(value) {
    if !IsObject(value)
        return false
    if Type(value) == "ts_runtime_Proxy"
        return value.Constructible
    if Type(value) == "ts_runtime_IntrinsicFunction"
        return !!value.ConstructorBody
    return value is Class || ObjHasOwnProp(value, "ts_runtime_sourceConstructor") ||
        ObjHasOwnProp(value, "ts_runtime_generatedClass")
}

ts_runtime_allocationPrototype(constructor) {
    prototype := ts_runtime_constructorPrototype(constructor)
    if ts_runtime_isObjectValue(prototype)
        return prototype
    ; GetFunctionRealm checks revocation after the observable prototype read.
    loop {
        if Type(constructor) == "ts_runtime_Proxy" {
            if !constructor.Handler
                throw TypeError("Revoked constructor proxy")
            constructor := constructor.Target
        } else if ObjHasOwnProp(constructor, "ts_runtime_boundConstructor") {
            constructor := constructor.ts_runtime_boundConstructor
        } else
            return prototype
    }
}

ts_runtime_constructorPrototype(constructor) {
    if constructor is ts_runtime_RecordData
        return constructor["prototype"]
    if ObjHasOwnProp(constructor, "ts_runtime_sourceConstructor")
        return ts_runtime_sourcePrototype(constructor)
    return HasProp(constructor, "Prototype") ? constructor.Prototype : ts_runtime_undefined()
}

ts_runtime_sourcePrototype(constructor) => constructor.ts_runtime_sourcePrototypeValue

ts_runtime_constructWithTarget(constructor, newTarget, args*) {
    if !ts_runtime_isConstructor(constructor) || !ts_runtime_isConstructor(newTarget)
        throw TypeError("Expected a constructor")
    if Type(constructor) == "ts_runtime_Proxy"
        return constructor.ConstructWithTarget(newTarget, args*)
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
            prototype := ts_runtime_allocationPrototype(newTarget)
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

export const classRuntime = `ts_runtime_createClass(base, nullPrototype := false, nameKey := "", className := "", defaultDerived := false) {
    if base == ts_runtime_null() {
        base := Object
        nullPrototype := true
    }
    base := ts_runtime_classBase(base, ts_runtime_initializeWrappedBase)
    return ts_runtime_allocateClass(base, nullPrototype, nameKey, className, defaultDerived)
}

ts_runtime_allocateClass(base, nullPrototype := false, nameKey := "", className := "", defaultDerived := false) {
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
    if defaultDerived
        classValue.DefineProp("ts_runtime_defaultDerived", {Value: base})
    if nameKey != ""
        classValue.DefineProp(nameKey, {Get: ts_runtime_className.Bind(className)})
    return classValue
}

ts_runtime_className(value, *) => value

ts_runtime_classBase(constructor, initialize := unset) {
    if IsObject(constructor) && ObjHasOwnProp(constructor, "ts_runtime_sourceConstructor") {
        prototype := ts_runtime_constructorPrototype(constructor)
        if !ts_runtime_isObjectValue(prototype) && prototype != ts_runtime_null()
            throw TypeError("The superclass prototype must be an object or null")
        adapter := ts_runtime_allocateClass(Object)
        adapter.DefineProp("ts_runtime_sourceBase", {Value: constructor})
        adapter.Prototype.DefineProp("ts_runtime_nativePrototype", {Value: prototype})
        ts_runtime_defineClassMethod(adapter.Prototype, "__New", ts_runtime_initializeFunctionBase.Bind(constructor))
        return adapter
    }
    if Type(constructor) != "ts_runtime_IntrinsicFunction"
        return Type(constructor) == "ts_runtime_Proxy" ? ts_runtime_wrappedClassBase(constructor, initialize?) : constructor
    if ObjHasOwnProp(constructor, "ts_runtime_classBaseFactory")
        return constructor.ts_runtime_classBaseFactory.Call()
    if !ObjHasOwnProp(constructor, "NativeClass") || constructor.ConstructorBody != constructor.NativeClass
        return ts_runtime_wrappedClassBase(constructor, initialize?)
    if !ObjHasOwnProp(constructor, "ts_runtime_nativeClassBase") {
        adapter := ts_runtime_allocateClass(constructor.NativeClass)
        adapter.DefineProp("ts_runtime_builtinConstructor", {Value: constructor})
        adapter.Prototype.DefineProp("ts_runtime_nativePrototype", {Value: constructor["prototype"]})
        constructor.DefineProp("ts_runtime_nativeClassBase", {Value: adapter})
    }
    return constructor.ts_runtime_nativeClassBase
}

ts_runtime_wrappedClassBase(constructor, initialize?) {
    if !ts_runtime_isConstructor(constructor)
        throw TypeError("The superclass is not a constructor")
    prototype := ts_runtime_constructorPrototype(constructor)
    ts_runtime_requirePrototype(prototype)
    adapter := ts_runtime_allocateClass(Object)
    adapter.DefineProp("ts_runtime_builtinConstructor", {Value: constructor})
    adapter.Prototype.DefineProp("ts_runtime_nativePrototype", {Value: prototype})
    if IsSet(initialize)
        ts_runtime_defineClassMethod(adapter.Prototype, "__New", initialize.Bind(constructor))
    return adapter
}

ts_runtime_initializeWrappedBase(constructor, receiver, args*) {
    target := ts_runtime_newTarget()
    if target == ts_runtime_undefined()
        target := ts_runtime_classRead(receiver, "ts_runtime_constructorMember")
    return ts_runtime_constructWithTarget(constructor, target, args*)
}

ts_runtime_registerClassPrototype(classValue) {
    prototype := classValue.Prototype
    prototype.DefineProp("ts_runtime_classPrototype", {Value: true})
    prototype.DefineProp("ts_runtime_classOwner", {Value: classValue})
    if !ObjHasOwnProp(prototype, "ts_runtime_constructorMember")
        prototype.DefineProp("ts_runtime_constructorMember", {Value: classValue})
    ts_runtime_trackClassField(prototype, "ts_runtime_constructorMember")
    return classValue
}

ts_runtime_constructClass(classValue, args*) {
    instance := ts_runtime_allocateClassObject(classValue.Prototype)
    ObjSetBase(instance, classValue.Prototype)
    result := instance.__New(args*)
    return ts_runtime_isObjectValue(result) ? result : instance
}

ts_runtime_constructClassWithTarget(constructor, newTarget, args*) {
    intrinsic := Type(constructor) == "ts_runtime_IntrinsicFunction" ? constructor : false
    if intrinsic && ObjHasOwnProp(intrinsic, "ts_runtime_validateArguments")
        intrinsic.ts_runtime_validateArguments.Call(args*)
    if intrinsic && !ObjHasOwnProp(intrinsic, "ts_runtime_classBaseFactory") &&
        (!ObjHasOwnProp(intrinsic, "NativeClass") || intrinsic.ConstructorBody != intrinsic.NativeClass) {
        prototype := ts_runtime_allocationPrototype(newTarget)
        instance := ObjHasOwnProp(intrinsic, "ts_runtime_objectConstructor")
            ? ts_runtime_RecordMap() : intrinsic.Construct(args*)
        if ts_runtime_isObjectValue(prototype)
            ts_runtime_installPrototype(instance, prototype)
        return instance
    }
    constructor := ts_runtime_classBase(constructor)
    if intrinsic && ObjHasOwnProp(intrinsic, "ts_runtime_nativeClassBase") {
        if HasMethod(intrinsic.NativeClass, "PrepareConstructArguments")
            args := intrinsic.NativeClass.PrepareConstructArguments(args*)
        if HasProp(intrinsic.NativeClass.Prototype, "ts_runtime_jsTypedArrayName") &&
            args.Length && !ts_runtime_isObjectValue(args[1]) {
            count := ts_runtime_toInteger(args[1])
            if count < 0 || count > 9007199254740991
                throw ts_runtime_RangeError("Invalid typed array length")
            args[1] := Float(count)
        }
        prototype := ts_runtime_allocationPrototype(newTarget)
        if !(prototype is intrinsic.NativeClass) {
            instance := intrinsic.Construct(args*)
            if ts_runtime_isObjectValue(prototype)
                ts_runtime_installPrototype(instance, prototype)
            return instance
        }
    }
    newTarget := ts_runtime_classBase(newTarget)
    if !HasProp(constructor, "Prototype") || !HasProp(newTarget, "Prototype")
        throw TypeError("Incompatible constructor allocation")
    if intrinsic && ObjHasOwnProp(intrinsic, "ts_runtime_nativeClassBase") &&
        !(newTarget.Prototype is intrinsic.NativeClass)
        throw TypeError("Incompatible native constructor allocation")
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

ts_runtime_checkClassDefinition(target, key) {
    if ObjHasOwnProp(target, "Prototype") && ts_runtime_classNameTable().Get(key, "") == "prototype"
        throw TypeError("Cannot redefine the class prototype")
}

ts_runtime_defineClassMethod(target, key, callback) {
    ts_runtime_checkClassDefinition(target, key)
    if target.HasOwnProp(key)
        target.DeleteProp(key)
    target.DefineProp(key, {Call: callback})
}

ts_runtime_defineClassAccessor(target, key, accessor, callback) {
    ts_runtime_checkClassDefinition(target, key)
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

ts_runtime_superMethod(home, receiver, key, read := false) {
    if key == "__New" && ObjGetBase(home) == Object.Prototype
        return ObjHasOwnProp(home, "ts_runtime_nullClassPrototype") ? ts_runtime_nullSuper : ts_runtime_objectSuper
    base := ObjGetBase(home)
    if key != "__New" && (base == Object.Prototype || ObjHasOwnProp(home, "ts_runtime_prototypeOverride")) {
        property := ts_runtime_classNameTable().Get(key, key)
        return ts_runtime_bindReceiver(ts_runtime_objectSuperRead(home, receiver, property), receiver)
    }
    if !ObjHasOwnProp(base, key) {
        property := ts_runtime_superFunctionProperty(base, key)
        if !(property is Integer)
            return property
    }
    descriptor := ts_runtime_classDescriptor(base, key)
    if descriptor {
        if descriptor.HasOwnProp("Call")
            return read ? ts_runtime_methodFunction(descriptor.Owner, descriptor.Call) : descriptor.Call.Bind(receiver)
        if descriptor.HasOwnProp("Get")
            return descriptor.Get.Call(receiver)
        if descriptor.HasOwnProp("Value")
            return descriptor.Value
    }
    if ObjHasOwnProp(base, "ts_runtime_builtinPrototype") && SubStr(key, 1, 18) == "ts_runtime_symbol_" {
        symbol := ts_runtime_wellKnownSymbol(SubStr(key, 19))
        prototype := ts_runtime_builtInPrototype(base.ts_runtime_builtinPrototype)
        return ts_runtime_bindReceiver(prototype.ReadProperty(symbol, receiver), receiver)
    }
    keys := ts_runtime_classNameTable()
    if keys.Has(key) {
        if HasProp(base, "ts_runtime_nativePrototype")
            return ts_runtime_bindReceiver(ts_runtime_readClassPrototype(base.ts_runtime_nativePrototype, keys[key], receiver), receiver)
        if HasProp(base, "ts_runtime_sourceBase")
            return ts_runtime_bindReceiver(ts_runtime_dynamicRead(base.ts_runtime_sourceBase, keys[key]), receiver)
        if HasProp(base, "ts_runtime_builtinConstructor")
            return ts_runtime_bindReceiver(base.ts_runtime_builtinConstructor.ReadProperty(keys[key], receiver), receiver)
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
    owner := ObjHasOwnProp(home, "ts_runtime_classOwner") ? home.ts_runtime_classOwner : false
    if owner && ObjHasOwnProp(owner, "ts_runtime_prototypeOverride") {
        parent := owner.ts_runtime_prototypeOverride
        if !ts_runtime_isConstructor(parent)
            throw TypeError("The superclass is not a constructor")
        result := ts_runtime_constructWithTarget(parent, ts_runtime_newTarget(), args*)
    } else
        result := ts_runtime_superMethod(home, target, "__New").Call(args*)
    if initialized
        throw UnsetError("The derived constructor already initialized this")
    return ts_runtime_isObjectValue(result) ? result : target
}

ts_runtime_derivedThis(initialized, receiver) {
    if !initialized
        throw UnsetError("The derived constructor must initialize this")
    return receiver
}

ts_runtime_completeDerived(result, initialized, receiver) {
    if ts_runtime_isObjectValue(result)
        return result
    if result != ts_runtime_undefined()
        throw TypeError("A derived constructor returned a primitive")
    return ts_runtime_derivedThis(initialized, receiver)
}

ts_runtime_initializeFunctionBase(callback, receiver, args*) {
    targets := ts_runtime_constructionTargets()
    context := targets.Length ? targets[-1] : false
    if context
        context.OrdinaryPending := callback.ts_runtime_sourceConstructor == 2
    try return ts_runtime_callWithReceiver(callback, receiver, args*)
    finally {
        if context
            context.OrdinaryPending := false
    }
}

ts_runtime_computedSuperWrite(home, receiver, property, value) {
    return ts_runtime_superWrite(home, receiver, ts_runtime_classKey(property), value)
}

ts_runtime_superWrite(home, receiver, key, value) {
    base := ObjGetBase(home)
    if receiver is ts_runtime_RecordData || base == Object.Prototype || ObjHasOwnProp(home, "ts_runtime_prototypeOverride") || ts_runtime_classPropertyState(receiver)
        return ts_runtime_objectSuperWrite(ts_runtime_objectGetPrototype(home), receiver, ts_runtime_classNameTable().Get(key, key), value)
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

ts_runtime_readClassPrototype(prototype, key, receiver) {
    if ts_runtime_isNullish(prototype)
        return ts_runtime_undefined()
    return prototype is ts_runtime_RecordData ? prototype.ReadProperty(key, receiver) : ts_runtime_dynamicRead(prototype, key)
}

ts_runtime_classRead(receiver, key) {
    if ObjHasOwnProp(receiver, "ts_runtime_prototypeOverride") && ts_runtime_classNameTable().Has(key)
        return ts_runtime_overriddenProperty(receiver, ts_runtime_classNameTable()[key], receiver)
    descriptor := ts_runtime_classDescriptor(receiver, key)
    if !descriptor {
        if receiver is ts_runtime_RecordData || receiver is ts_runtime_StringValue || HasProp(receiver, "ts_runtime_staticArrayConstructor") || HasProp(receiver, "ts_runtime_builtinConstructor") ||
            HasProp(receiver, "ts_runtime_nativePrototype") || HasProp(receiver, "ts_runtime_sourceBase") ||
            HasMethod(receiver, "ts_runtime_intrinsicPrototype") || ts_runtime_canStringifyFunction(receiver) {
            keys := ts_runtime_classNameTable()
            if keys.Has(key)
                return ts_runtime_dynamicRead(receiver, keys[key])
        }
        return ts_runtime_undefined()
    }
    return ts_runtime_readClassSlot(receiver, key, descriptor)
}

ts_runtime_readClassSlot(receiver, key, descriptor := unset) {
    if !IsSet(descriptor) {
        if ObjHasOwnProp(receiver, "ts_runtime_prototypeOverride") && ts_runtime_classNameTable().Has(key)
            return ts_runtime_overriddenProperty(receiver, ts_runtime_classNameTable()[key], receiver)
        descriptor := ts_runtime_classDescriptor(receiver, key)
        if !descriptor
            return ts_runtime_undefined()
    }
    if descriptor.HasOwnProp("Call")
        return ts_runtime_methodFunction(descriptor.Owner, descriptor.Call)
    if descriptor.HasOwnProp("Get")
        return descriptor.Get.Call(receiver)
    return descriptor.HasOwnProp("Value") ? descriptor.Value : ts_runtime_undefined()
}

ts_runtime_classInvoke(callback, args*) {
    if !IsObject(callback) || !HasMethod(callback, "Call")
        throw TypeError("Class member is not callable")
    return callback(args*)
}

ts_runtime_classCallTarget(receiver, key) {
    if ObjHasOwnProp(receiver, "ts_runtime_prototypeOverride")
        return ts_runtime_bindReceiver(ts_runtime_classRead(receiver, key), receiver)
    descriptor := ts_runtime_classDescriptor(receiver, key)
    if descriptor && descriptor.HasOwnProp("Call")
        return descriptor.Call.Bind(receiver)
    return ts_runtime_bindReceiver(ts_runtime_classRead(receiver, key), receiver)
}`

export const classKeyRuntime = `ts_runtime_classNameTable() {
    static names := ts_runtime_classStaticNames()
    return names
}

ts_runtime_classStringKeys() {
    static keys := ts_runtime_classKeys()
    return keys
}

ts_runtime_classKey(value) => ts_runtime_memberKey(ts_runtime_propertyKey(value))

ts_runtime_memberKey(key) {
    static keys := ts_runtime_classStringKeys()
    static nextKey := 0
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
    if receiver is ts_runtime_RecordData && ts_runtime_classNameTable().Has(key)
        return ts_runtime_dynamicWrite(receiver, ts_runtime_classNameTable()[key], value)
    if ObjHasOwnProp(receiver, "ts_runtime_prototypeOverride") && ts_runtime_classNameTable().Has(key)
        return ts_runtime_dynamicWrite(receiver, ts_runtime_classNameTable()[key], value)
    return ts_runtime_writeClassMember(receiver, key, value)
}

ts_runtime_writeClassMember(receiver, key, value) {
    if !ts_runtime_classPropertyTarget(receiver) {
        receiver.%key% := value
        if ObjHasOwnProp(receiver, key)
            ts_runtime_trackClassField(receiver, key)
        return value
    }
    if !ObjHasOwnProp(receiver, key) && ts_runtime_canStringifyFunction(receiver) {
        name := ts_runtime_classNameTable().Get(key, "")
        cursor := ts_runtime_objectGetPrototype(receiver)
        while ts_runtime_isObjectValue(cursor) {
            if ts_runtime_ownPropertyDescriptor(cursor, name) {
                setter := ts_runtime_inheritedSetter(cursor, name)
                if !setter
                    throw TypeError("Cannot shadow a read-only function property")
                if IsObject(setter) {
                    ts_runtime_dynamicInvoke(setter, receiver, value)
                    return value
                }
                break
            }
            cursor := ts_runtime_objectGetPrototype(cursor)
        }
    }
    if !ts_runtime_classTrySet(receiver, key, value, receiver)
        throw TypeError("Cannot assign to a class property")
    return value
}

ts_runtime_classDefineField(receiver, member, value) {
    ts_runtime_checkClassDefinition(receiver, member)
    if receiver is ts_runtime_RecordData && ts_runtime_classNameTable().Has(member) {
        ts_runtime_defineOwnDescriptor(receiver, ts_runtime_classNameTable()[member], ts_runtime_dataDescriptor(value))
        return
    }
    state := ts_runtime_classPropertyState(receiver)
    if state {
        if !ObjHasOwnProp(receiver, member) && !state.Extensible
            throw TypeError("Cannot initialize a field on a nonextensible object")
        if state.Descriptors.Has(member) {
            if !state.Descriptors[member]["configurable"]
                throw TypeError("Cannot redefine a nonconfigurable field")
            state.Descriptors.Delete(member)
            receiver.DeleteProp(member)
        }
    }
    ts_runtime_defineField(receiver, member, value)
}

ts_runtime_classPropertyTarget(value) {
    return ts_runtime_isObjectValue(value) && (HasProp(value, "ts_runtime_classPrototype") ||
        !(value is Map || value is Array || value is ts_runtime_RegExpData))
}

ts_runtime_classPropertyState(value, create := false) {
    if !ObjHasOwnProp(value, "ts_runtime_classProperties") {
        if !create
            return false
        value.DefineProp("ts_runtime_classProperties", {Value: {Extensible: true, Descriptors: Map()}})
    }
    return value.ts_runtime_classProperties
}

ts_runtime_classStoredDescriptor(value, member) {
    state := ts_runtime_classPropertyState(value)
    return state ? state.Descriptors.Get(member, false) : false
}

ts_runtime_classTrySet(target, member, value, receiver) {
    key := ts_runtime_classNameTable().Get(member, "")
    if HasProp(target, "ts_runtime_jsTypedArrayName") && ts_runtime_canonicalTypedIndex(key, &index)
        return ts_runtime_typedIndexSet(target, index, value, receiver)
    if key == "prototype" && ObjHasOwnProp(target, "Prototype")
        return false
    inherited := ts_runtime_classDescriptor(target, member)
    if inherited {
        stored := ts_runtime_classStoredDescriptor(inherited.Owner, member)
        if stored {
            if stored.Has("set") {
                setter := stored["set"]
                if setter == ts_runtime_undefined()
                    return false
                ts_runtime_callWithReceiver(setter, receiver, value)
                return true
            }
            if !stored["writable"]
                return false
        } else if inherited.HasOwnProp("Set") {
            inherited.Set.Call(receiver, value)
            return true
        } else if inherited.HasOwnProp("Get")
            return false
    } else if !(ts_runtime_sourceFunctionProperty(target, key) is Integer)
        return false
    if !ts_runtime_isObjectValue(receiver)
        return false
    if receiver != target && (receiver is Map || receiver is Array || receiver is ts_runtime_RegExpData ||
        HasProp(receiver, "ts_runtime_jsTypedArrayName"))
        return ts_runtime_reflectSetOther(receiver, key, value)
    state := ts_runtime_classPropertyState(receiver)
    own := ObjHasOwnProp(receiver, member) ? receiver.GetOwnPropDesc(member) : false
    if !own && state && !state.Extensible
        return false
    if own {
        stored := state ? state.Descriptors.Get(member, false) : false
        if stored && (!stored.Has("writable") || !stored["writable"]) ||
            !stored && (own.HasOwnProp("Get") || own.HasOwnProp("Set"))
            return false
        if own.HasOwnProp("Call") {
            descriptor := Map("value", value, "writable", true, "enumerable", false, "configurable", true)
            ts_runtime_classStoreDescriptor(receiver, member, descriptor)
            return true
        }
    }
    receiver.DefineProp(member, {Value: value})
    ts_runtime_trackClassField(receiver, member)
    return true
}

ts_runtime_classStoreDescriptor(receiver, member, descriptor) {
    if descriptor.Has("value") && descriptor["writable"]
        native := {Value: descriptor["value"]}
    else if descriptor.Has("value")
        native := {Get: ts_runtime_classDataValue.Bind(descriptor["value"]), Set: ts_runtime_classRejectWrite}
    else
        native := {Get: ts_runtime_classGetter.Bind(descriptor["get"]), Set: ts_runtime_classSetter.Bind(descriptor["set"])}
    if ObjHasOwnProp(receiver, member)
        receiver.DeleteProp(member)
    receiver.DefineProp(member, native)
    ts_runtime_classPropertyState(receiver, true).Descriptors[member] := descriptor
    ts_runtime_trackClassField(receiver, member)
}

ts_runtime_classDataValue(value, receiver) => value
ts_runtime_classGetter(getter, receiver) {
    return getter == ts_runtime_undefined() ? ts_runtime_undefined() : ts_runtime_callWithReceiver(getter, receiver)
}
ts_runtime_classSetter(setter, receiver, value) {
    if setter == ts_runtime_undefined()
        return ts_runtime_classRejectWrite()
    ts_runtime_callWithReceiver(setter, receiver, value)
}
ts_runtime_classRejectWrite(*) {
    throw TypeError("Cannot assign to a read-only class property")
}

ts_runtime_classDelete(receiver, member) {
    state := ts_runtime_classPropertyState(receiver)
    if state && state.Descriptors.Has(member) {
        if !state.Descriptors[member]["configurable"]
            return false
        state.Descriptors.Delete(member)
    }
    if ObjHasOwnProp(receiver, member) {
        receiver.DeleteProp(member)
        if ObjHasOwnProp(receiver, "ts_runtime_fieldOrder") {
            ordered := receiver.ts_runtime_fieldOrder
            if ordered.Keys.Has(member) {
                ordered.Keys.Delete(member)
                for position, tracked in ordered.Order {
                    if tracked == member {
                        ordered.Order.RemoveAt(position)
                        break
                    }
                }
            }
        }
    }
    return true
}`

export const privateMemberRuntime = `ts_runtime_privateInstall(receiver, owner, key) {
    if !receiver.HasOwnProp("ts_runtime_privateElements")
        receiver.DefineProp("ts_runtime_privateElements", {Value: Map()})
    else if receiver.ts_runtime_privateElements.Has(key)
        throw TypeError("Private member already installed")
    receiver.ts_runtime_privateElements[key] := owner
    ; A superclass can return a replacement receiver with an unrelated prototype.
    if receiver != owner && !HasProp(receiver, key) && ObjHasOwnProp(owner.Prototype, key)
        receiver.DefineProp(key, owner.Prototype.GetOwnPropDesc(key))
}

ts_runtime_privateField(receiver, owner, key, value) {
    ts_runtime_privateInstall(receiver, owner, key)
    receiver.DefineProp(key, {Value: value})
}

ts_runtime_privateHas(receiver, owner, key) {
    if !IsObject(receiver) || ts_runtime_isNullish(receiver) || Type(receiver) == "ts_runtime_BigInt"
        throw TypeError("Private membership requires an object")
    if !receiver.HasOwnProp("ts_runtime_privateElements")
        return false
    installed := receiver.ts_runtime_privateElements
    return installed.Has(key) && installed[key] == owner
}

ts_runtime_privateReceiver(receiver, owner, key, reading := true) {
    if !ts_runtime_privateHas(receiver, owner, key)
        throw TypeError("Receiver does not have the private member")
    if reading {
        descriptor := ts_runtime_classDescriptor(receiver, key)
        if descriptor && descriptor.HasOwnProp("Set") && !descriptor.HasOwnProp("Get")
            throw TypeError("Private accessor has no getter")
    }
    return receiver
}

ts_runtime_privateWrite(receiver, owner, key, value) {
    target := ts_runtime_privateReceiver(receiver, owner, key, false)
    descriptor := ts_runtime_classDescriptor(target, key)
    if !descriptor || descriptor.HasOwnProp("Call") ||
        descriptor.HasOwnProp("Get") && !descriptor.HasOwnProp("Set")
        throw TypeError("Cannot assign to this private member")
    target.%key% := value
    return value
}`
