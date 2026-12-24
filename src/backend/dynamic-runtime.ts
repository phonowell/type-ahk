export const dynamicRuntime = `ts_runtime_dynamicRead(receiver, key) {
    if key is Float && Type(receiver) == "Array" && key >= 0 && key < receiver.Length
        && (slot := Integer(key)) == key && receiver.Has(slot + 1)
        && !ObjHasOwnProp(receiver, "ts_runtime_arrayPropertyState") && !ObjHasOwnProp(receiver, "ts_runtime_prototypeOverride")
        return receiver[slot + 1]
    keyed := receiver is ts_runtime_KeyedStorage
    if !keyed && ts_runtime_isNullish(receiver)
        throw TypeError("Cannot read a property of null or undefined")
    if Type(key) != "String"
        key := ts_runtime_propertyKey(key)
    return ts_runtime_readKey(receiver, key, keyed)
}

ts_runtime_readKey(receiver, key, keyed := unset) {
    static classKeys := ts_runtime_classStringKeys()
    if !IsSet(keyed)
        keyed := receiver is ts_runtime_KeyedStorage
    if keyed && Type(key) == "String" && key != "length" && key != "name"
        && !ObjHasOwnProp(receiver, "ts_runtime_prototypeOverride") {
        member := classKeys.Get(key, "")
        if member == "" || !HasProp(receiver, member)
            return receiver.ts_runtime_intrinsicPrototype().ReadProperty(key, receiver)
    }
    if receiver is ts_runtime_RecordData
        return receiver[key]
    if IsObject(receiver) && ObjHasOwnProp(receiver, "ts_runtime_prototypeOverride") {
        if HasProp(receiver, "ts_runtime_jsTypedArrayName") && ts_runtime_canonicalTypedIndex(key, &index)
            return ts_runtime_validTypedIndex(receiver, index) ? receiver.Read(index) : ts_runtime_undefined()
        return ts_runtime_overriddenProperty(receiver, key, receiver)
    }
    if receiver is ts_runtime_PrimitiveBox || receiver is ts_runtime_StringValue {
        member := ts_runtime_memberKey(key)
        if ObjHasOwnProp(receiver, member)
            return ts_runtime_readClassSlot(receiver, member)
    } else if receiver is Error && ObjHasOwnProp(receiver, "ts_runtime_classProperties") {
        member := ts_runtime_memberKey(key)
        if ts_runtime_classStoredDescriptor(receiver, member)
            return ts_runtime_readClassSlot(receiver, member)
    }
    if receiver is Error && Type(key) == "String" &&
        (key == "constructor" || key == "name" || key == "message" || key == "cause" || key == "stack" || key == "errors")
        return ts_runtime_errorInstanceProperty(receiver, key)
    if receiver is Map
        return receiver.Get(key, ts_runtime_undefined())
    if receiver is ts_runtime_RegExpState
        return receiver.ReadProperty(key, receiver)
    if receiver is Array {
        if Type(key) == "String" && key == "length"
            return Float(ts_runtime_arraySize(receiver))
        index := Type(key) == "String" ? ts_runtime_arrayKey(key) : 0
        if index && index <= receiver.Length && receiver.Has(index)
            return ts_runtime_arrayReadOwn(receiver, key, index, receiver)
        state := ts_runtime_arrayProperties(receiver)
        if state && state.Descriptors.HasOwnKey(key)
            return ts_runtime_arrayReadOwn(receiver, key, index, receiver)
    }
    if IsObject(receiver) && HasProp(receiver, "ts_runtime_jsTypedArrayName") &&
        ts_runtime_canonicalTypedIndex(key, &index)
        return ts_runtime_validTypedIndex(receiver, index) ? receiver.Read(index) : ts_runtime_undefined()
    if Type(receiver) == "String" || receiver is ts_runtime_StringValue {
        value := ts_runtime_stringOwn(ts_runtime_stringSource(receiver), key)
        if value != ts_runtime_undefined()
            return value
        return ts_runtime_readPrototype(ts_runtime_stringIntrinsic()["prototype"], key, receiver)
    }
    if Type(receiver) == "ts_runtime_SymbolValue" ||
        Type(receiver) == "ts_runtime_PrimitiveBox" && Type(receiver.Value) == "ts_runtime_SymbolValue" {
        prototype := ts_runtime_symbolIntrinsic()["prototype"]
        return prototype.ReadProperty(key, receiver)
    }
    primitive := receiver is ts_runtime_PrimitiveBox ? receiver.Value : receiver
    switch Type(primitive) {
    case "Float": return ts_runtime_readPrototype(ts_runtime_scalarIntrinsic("Number")["prototype"], key, receiver)
    case "Integer": return ts_runtime_readPrototype(ts_runtime_scalarIntrinsic("Boolean")["prototype"], key, receiver)
    case "ts_runtime_BigInt": return ts_runtime_readPrototype(ts_runtime_bigintIntrinsic()["prototype"], key, receiver)
    }
    if !ts_runtime_isObjectValue(receiver)
        return ts_runtime_readPrototype(ts_runtime_objectPrototype(), key, receiver)
    if key == "prototype" {
        if ObjHasOwnProp(receiver, "ts_runtime_sourceConstructor")
            return ts_runtime_sourcePrototype(receiver)
        if ObjHasOwnProp(receiver, "Prototype")
            return receiver.Prototype
    }
    member := ts_runtime_memberKey(key)
    descriptor := ts_runtime_classDescriptor(receiver, member)
    if !ObjHasOwnProp(receiver, member) {
        property := ts_runtime_sourceFunctionProperty(receiver, key)
        if !(property is Integer)
            return property
    }
    if !ObjHasOwnProp(receiver, member) && HasMethod(receiver, "ts_runtime_intrinsicPrototype") &&
        (!descriptor || !HasProp(receiver, "ts_runtime_classPrototype")) {
        prototype := receiver.ts_runtime_intrinsicPrototype()
        return prototype is ts_runtime_RecordData ? prototype.ReadProperty(key, receiver) : ts_runtime_readKey(prototype, key)
    }
    if descriptor && descriptor.HasOwnProp("Call")
        return ts_runtime_methodFunction(descriptor.Owner, descriptor.Call)
    if !descriptor && HasProp(receiver, "ts_runtime_staticArrayConstructor")
        return ts_runtime_arrayIntrinsic().ReadProperty(key, receiver)
    if !descriptor && HasProp(receiver, "ts_runtime_builtinConstructor")
        return receiver.ts_runtime_builtinConstructor.ReadProperty(key, receiver)
    if !descriptor && HasProp(receiver, "ts_runtime_sourceBase")
        return ts_runtime_readKey(receiver.ts_runtime_sourceBase, key)
    if !descriptor && HasProp(receiver, "ts_runtime_nativePrototype")
        return ts_runtime_isNullish(receiver.ts_runtime_nativePrototype) ? ts_runtime_undefined()
            : receiver.ts_runtime_nativePrototype is ts_runtime_RecordData ? receiver.ts_runtime_nativePrototype.ReadProperty(key, receiver)
            : ts_runtime_readKey(receiver.ts_runtime_nativePrototype, key)
    if !descriptor && receiver is Array
        return ts_runtime_installedPrototype("Array").ReadProperty(key, receiver)
    if !descriptor && ts_runtime_canStringifyFunction(receiver) {
        prototype := ObjHasOwnProp(receiver, "ts_runtime_callablePrototype")
            ? receiver.ts_runtime_callablePrototype : ts_runtime_installedPrototype("Function")
        return prototype.ReadProperty(key, receiver)
    }
    if descriptor
        return ts_runtime_readClassSlot(receiver, member)
    if ObjHasOwnProp(receiver, "ts_runtime_nullClassPrototype")
        return ts_runtime_undefined()
    return ts_runtime_prototypeProperty(ts_runtime_objectGetPrototype(receiver), key, receiver)
}

ts_runtime_readPrototype(prototype, key, receiver) {
    return prototype.ReadProperty(key, receiver)
}

ts_runtime_overriddenProperty(object, key, receiver) {
    descriptor := ts_runtime_ownPropertyDescriptor(object, key)
    return descriptor ? ts_runtime_readDescriptor(descriptor, receiver)
        : ts_runtime_prototypeProperty(object.ts_runtime_prototypeOverride, key, receiver)
}

ts_runtime_dynamicWrite(receiver, key, value) {
    if ts_runtime_isNullish(receiver)
        throw TypeError("Cannot assign to a property of this value")
    key := ts_runtime_propertyKey(key)
    if receiver is ts_runtime_RegExpState {
        if key == "lastIndex"
            return receiver.LastIndex := value
        state := receiver.OwnProperties()
        if (state && state.HasOwnKey(key)) || !HasProp(receiver, ts_runtime_memberKey(key)) {
            if !receiver.TrySet(key, value, receiver)
                throw TypeError("Cannot assign to RegExp property")
            return value
        }
    }
    if !ts_runtime_isObjectValue(receiver) {
        prototype := ts_runtime_objectGetPrototype(receiver)
        if prototype is ts_runtime_RecordData && prototype.TrySet(key, value, receiver)
            return value
        throw TypeError("Cannot assign to a property of this value")
    }
    if (receiver is ts_runtime_StringValue && ts_runtime_stringOwn(ts_runtime_stringSource(receiver), key) != ts_runtime_undefined())
        throw TypeError("Cannot assign to a property of this value")
    if receiver is ts_runtime_RecordData {
        receiver[key] := value
        return value
    }
    if key == "prototype" && ObjHasOwnProp(receiver, "ts_runtime_sourceConstructor") {
        if ObjHasOwnProp(receiver, "ts_runtime_prototypeLocked")
            throw TypeError("Cannot assign to a read-only prototype")
        receiver.ts_runtime_sourcePrototypeValue := value
        return value
    }
    if receiver is Array {
        if !ts_runtime_arraySetProperty(receiver, key, value)
            throw TypeError("Cannot assign to array property")
        return value
    }
    if HasProp(receiver, "ts_runtime_jsTypedArrayName") && ts_runtime_canonicalTypedIndex(key, &index)
        return receiver.Write(index, value)
    if ObjHasOwnProp(receiver, "ts_runtime_prototypeOverride") || receiver is ts_runtime_PrimitiveBox ||
        receiver is ts_runtime_StringValue || receiver is Error || HasMethod(receiver, "ts_runtime_intrinsicPrototype") {
        if !ts_runtime_setOverriddenProperty(receiver, key, value, receiver)
            throw TypeError("Cannot assign to the property")
        return value
    }
    member := ts_runtime_memberKey(key)
    if !ObjHasOwnProp(receiver, member) && !(ts_runtime_sourceFunctionProperty(receiver, key) is Integer)
        throw TypeError("Cannot assign to a read-only function property")
    return ts_runtime_writeClassMember(receiver, member, value)
}

ts_runtime_dynamicKey(receiver, key) {
    if ts_runtime_isNullish(receiver)
        throw TypeError("Cannot read a property of null or undefined")
    return ts_runtime_propertyKey(key)
}

ts_runtime_dynamicHas(key, receiver) {
    if !ts_runtime_isObjectValue(receiver)
        throw TypeError("The right operand of in must be an object")
    key := ts_runtime_propertyKey(key)
    while ts_runtime_isObjectValue(receiver) {
        if receiver is ts_runtime_RecordData
            return receiver.Has(key)
        if HasProp(receiver, "ts_runtime_jsTypedArrayName") && ts_runtime_canonicalTypedIndex(key, &index)
            return ts_runtime_validTypedIndex(receiver, index)
        if ts_runtime_ownPropertyDescriptor(receiver, key)
            return true
        receiver := ts_runtime_objectGetPrototype(receiver)
    }
    return false
}

ts_runtime_dynamicInvoke(callback, receiver, args*) {
    category := Type(callback)
    if category == "ts_runtime_Proxy"
        return callback.Invoke(receiver, args*)
    if category == "ts_runtime_IntrinsicFunction" {
        if ObjHasOwnProp(callback, "ts_runtime_receiverBody")
            return callback.Implementation.Call(receiver, args*)
        return callback.Implementation.Call(args*)
    }
    if !IsObject(callback) || !HasMethod(callback, "Call") || HasProp(callback, "Prototype")
        throw TypeError("Value is not callable")
    return ts_runtime_callWithReceiver(callback, receiver, args*)
}`

export const instanceofRuntime = `ts_runtime_instanceOf(value, target) {
    loop {
        if !ts_runtime_isObjectValue(target)
            throw TypeError("The right operand of instanceof must be an object")
        key := ts_runtime_wellKnownSymbol("hasInstance")
        test := ts_runtime_dynamicRead(target, key)
        if !ts_runtime_isNullish(test) {
            if ts_runtime_typeOf(test) != "function"
                throw TypeError("Symbol.hasInstance must be callable")
            return ts_runtime_truthy(ts_runtime_dynamicInvoke(test, target, value))
        }
        if ts_runtime_typeOf(target) != "function"
            throw TypeError("The right operand of instanceof must be callable")
        if !ObjHasOwnProp(target, "ts_runtime_boundTarget")
            return ts_runtime_hasInstancePrototype(target, value)
        target := target.ts_runtime_boundTarget
    }
}

ts_runtime_ordinaryHasInstance(target, value := unset, *) {
    if ts_runtime_typeOf(target) != "function"
        return false
    value := value ?? ts_runtime_undefined()
    if ObjHasOwnProp(target, "ts_runtime_boundTarget")
        return ts_runtime_instanceOf(value, target.ts_runtime_boundTarget)
    return ts_runtime_hasInstancePrototype(target, value)
}

ts_runtime_hasInstancePrototype(target, value) {
    if !ts_runtime_isObjectValue(value)
        return false
    if target is ts_runtime_RecordData || ObjHasOwnProp(target, "ts_runtime_sourceConstructor") {
        if ObjHasOwnProp(target, "NativeErrorClass") && !ObjHasOwnProp(value, "ts_runtime_prototypeOverride")
            return value is target.NativeErrorClass || target.NativeErrorClass == UnsetError && value is UnsetItemError
        if ObjHasOwnProp(target, "NativeClass") && !ObjHasOwnProp(value, "ts_runtime_prototypeOverride")
            return value is target.NativeClass
        prototype := ts_runtime_constructorPrototype(target)
        if !ts_runtime_isObjectValue(prototype)
            throw TypeError("Constructor prototype must be an object")
        cursor := ts_runtime_objectGetPrototype(value)
        while ts_runtime_isObjectValue(cursor) {
            if cursor == prototype
                return true
            cursor := ts_runtime_objectGetPrototype(cursor)
        }
        return false
    }
    if !(target is Class) && !ObjHasOwnProp(target, "ts_runtime_generatedClass") {
        prototype := ts_runtime_dynamicRead(target, "prototype")
        if !ts_runtime_isObjectValue(prototype)
            throw TypeError("Constructor prototype must be an object")
        return ts_runtime_objectIsPrototypeOf(prototype, value)
    }
    if !HasProp(target, "Prototype") || !IsObject(target.Prototype)
        throw TypeError("Constructor prototype must be an object")
    return ts_runtime_objectIsPrototypeOf(target.Prototype, value)
}`

export function dynamicDeleteHandlers(regexp: boolean) {
  return `ts_runtime_deleteSuper(*) {
    throw UnsetError("Cannot delete a super property")
}

ts_runtime_dynamicDelete(receiver, key) {
    if ts_runtime_isNullish(receiver)
        throw TypeError("Cannot delete a property of null or undefined")
    key := ts_runtime_propertyKey(key)
    if receiver is Map
        return ts_runtime_recordDelete(receiver, key)
    if receiver is Array
        return ts_runtime_arrayDelete(receiver, key)
${regexp ? `    if receiver is ts_runtime_RegExpState && !ts_runtime_RegExpData_DeleteProperty(receiver, key)
        throw TypeError("Cannot delete a nonconfigurable RegExp property")
` : ''}    if Type(receiver) == "String" || Type(receiver) == "ts_runtime_BoxedString" {
        index := ts_runtime_arrayKey(key)
        if key == "length" || index && index <= StrLen(ts_runtime_stringSource(receiver))
            throw TypeError("Cannot delete a string index or length")
        if Type(receiver) == "String"
            return true
    }
    if !ts_runtime_isObjectValue(receiver)
        return true
    if ts_runtime_classPropertyTarget(receiver) && key == "prototype" && ObjHasOwnProp(receiver, "Prototype")
        throw TypeError("Cannot delete a class prototype")
    if key == "prototype" && ObjHasOwnProp(receiver, "ts_runtime_sourceConstructor")
        throw TypeError("Cannot delete a constructor prototype")
    if HasProp(receiver, "ts_runtime_jsTypedArrayName") && ts_runtime_canonicalTypedIndex(key, &index) {
        if ts_runtime_validTypedIndex(receiver, index)
            throw TypeError("Cannot delete a typed array element")
        return true
    }
    member := ts_runtime_memberKey(key)
    if !ts_runtime_classDelete(receiver, member)
        throw TypeError("Cannot delete a nonconfigurable property")
    if !(ts_runtime_sourceFunctionProperty(receiver, key) is Integer)
        receiver.DefineProp(ts_runtime_sourceFunctionSlot(key), {Value: false})
    return true
}`
}

export const dynamicDeleteRuntime = dynamicDeleteHandlers(true)

export const dynamicEnumerationRuntime = `ts_runtime_dynamicEnumeration(value) {
    keys := []
    seen := Map()
    while !ts_runtime_isNullish(value) {
        for key in ts_runtime_objectOwnKeys(value) {
            if seen.Has(key)
                continue
            seen[key] := true
            if ts_runtime_ownEnumerable(value, key)
                keys.Push(key)
        }
        value := ts_runtime_objectGetPrototype(value)
    }
    return keys
}

ts_runtime_enumerationHas(key, value) {
    while !ts_runtime_isNullish(value) {
        if value is ts_runtime_RecordData {
            if value.HasOwnKey(key)
                return value.IsEnumerable(key)
        } else {
            descriptor := ts_runtime_ownPropertyDescriptor(value, key)
            if descriptor
                return descriptor["enumerable"]
        }
        value := ts_runtime_objectGetPrototype(value)
    }
    return false
}`
