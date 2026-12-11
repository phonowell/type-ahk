export const receiverFunctionRuntime = `class ts_runtime_ReceiverCallable {
    __New(callback) {
        this.Callback := callback
    }

    Call(args*) => this.Callback.Call(ts_runtime_undefined(), args*)

    Invoke(receiver, args*) => this.Callback.Call(receiver, args*)
}

ts_runtime_receiverFunction(callback) => ts_runtime_ReceiverCallable(callback)

ts_runtime_methodFunction(owner, callback) {
    if !ObjHasOwnProp(owner, "ts_runtime_methodFunctions")
        owner.DefineProp("ts_runtime_methodFunctions", {Value: Map()})
    methods := owner.ts_runtime_methodFunctions
    if !methods.Has(callback)
        methods[callback] := ts_runtime_receiverFunction(callback)
    return methods[callback]
}

ts_runtime_registerReceiver(callback, implementation) {
    if !ObjHasOwnProp(callback, "ts_runtime_receiverBody")
        callback.DefineProp("ts_runtime_receiverBody", {Value: implementation})
    return callback
}

ts_runtime_bindReceiver(callback, receiver) {
    if Type(callback) == "ts_runtime_Proxy"
        return ObjBindMethod(callback, "Invoke", receiver)
    if callback is ts_runtime_ReceiverCallable
        return ObjBindMethod(callback, "Invoke", receiver)
    if Type(callback) == "ts_runtime_RecordMethod"
        return callback.Method.Bind(receiver)
    if IsObject(callback) && ObjHasOwnProp(callback, "ts_runtime_receiverBody")
        return callback.ts_runtime_receiverBody.Bind(receiver)
    return callback
}

ts_runtime_callWithReceiver(callback, receiver, args*) {
    if Type(callback) == "ts_runtime_Proxy"
        return callback.Invoke(receiver, args*)
    if callback is ts_runtime_ReceiverCallable
        return callback.Invoke(receiver, args*)
    if Type(callback) == "ts_runtime_RecordMethod"
        return callback.Method.Call(receiver, args*)
    if IsObject(callback) && ObjHasOwnProp(callback, "ts_runtime_receiverBody")
        return callback.ts_runtime_receiverBody.Call(receiver, args*)
    return callback.Call(args*)
}`

export const decoratorRuntime = `ts_runtime_newDecoratorMetadata(home) {
    parent := ts_runtime_classRead(ObjGetBase(home), ts_runtime_wellKnownSymbol("metadata").Member)
    metadata := ts_runtime_RecordMap()
    metadata.PrototypeLink := parent is ts_runtime_RecordMap ? parent : ts_runtime_null()
    return metadata
}

ts_runtime_publishDecoratorMetadata(classValue, metadata) {
    classValue.DefineProp(ts_runtime_wellKnownSymbol("metadata").Member, {Value: metadata})
}

ts_runtime_applyClassDecorators(value, callbacks, displayName, extras, metadata) {
    return ts_runtime_applyDecorators(value, callbacks, "class", displayName, false, false, false, extras, false, metadata)
}

ts_runtime_applyElementDecorators(home, key, callbacks, kind, displayName, isStatic, owner, extras, initializers, metadata) {
    descriptorKey := kind == "getter" ? "Get" : kind == "setter" ? "Set" : "Call"
    if kind == "field"
        value := ts_runtime_undefined()
    else {
        descriptor := home.GetOwnPropDesc(key)
        value := kind == "accessor"
            ? Map("get", ts_runtime_receiverFunction(descriptor.Get), "set", ts_runtime_receiverFunction(descriptor.Set))
            : ts_runtime_receiverFunction(descriptor.%descriptorKey%)
    }
    access := ts_runtime_decoratorAccess(key, kind, owner)
    replacement := ts_runtime_applyDecorators(value, callbacks, kind, displayName, isStatic, owner,
        access, extras, initializers, metadata)
    if kind == "field"
        return
    if kind == "accessor" {
        ts_runtime_defineClassAccessor(home, key, "Get", invokeGet)
        ts_runtime_defineClassAccessor(home, key, "Set", invokeSet)
    } else if kind == "method"
        ts_runtime_defineClassMethod(home, key, invoke)
    else
        ts_runtime_defineClassAccessor(home, key, descriptorKey, invoke)

    invoke(receiver, args*) => ts_runtime_callWithReceiver(replacement, receiver, args*)
    invokeGet(receiver) => ts_runtime_callWithReceiver(replacement["get"], receiver)
    invokeSet(receiver, value) => ts_runtime_callWithReceiver(replacement["set"], receiver, value)
}

ts_runtime_applyDecorators(value, callbacks, kind, displayName, isStatic, owner, access, extras, initializers, metadata) {
    Loop callbacks.Length {
        index := callbacks.Length - A_Index + 1
        replacement := ts_runtime_callDecorator(callbacks[index], value, kind, displayName, isStatic, owner, access, extras, metadata)
        if replacement == ts_runtime_undefined()
            continue
        if kind == "accessor" {
            if !(replacement is Map)
                throw TypeError("Auto-accessor decorators must return a record")
            value := value.Clone()
            for key in ["get", "set", "init"] {
                callback := ts_runtime_optionalField(replacement, key)
                if callback == ts_runtime_undefined()
                    continue
                if !ts_runtime_decoratorCallable(callback)
                    throw TypeError("Invalid auto-accessor decorator function")
                if key == "init"
                    initializers.InsertAt(1, callback)
                else
                    value[key] := callback
            }
            continue
        }
        if !ts_runtime_decoratorCallable(replacement) || kind == "class" && !HasProp(replacement, "Prototype")
            throw TypeError("Invalid replacement from " . kind . " decorator")
        if kind == "field"
            initializers.InsertAt(1, replacement)
        else
            value := replacement
    }
    return value
}

ts_runtime_callDecorator(callback, value, kind, displayName, isStatic, owner, access, extras, metadata) {
    active := true
    context := Map("kind", kind, "name", displayName, "addInitializer", addInitializer, "metadata", metadata)
    if kind != "class" {
        context["static"] := isStatic
        context["private"] := !!owner
        context["access"] := access.Clone()
    }
    try return callback.Call(value, context)
    finally active := false

    addInitializer(initializer) {
        if !active || !ts_runtime_decoratorCallable(initializer)
            throw TypeError("Invalid decorator initializer")
        extras.Push(initializer)
        return ts_runtime_undefined()
    }
}

ts_runtime_decoratorCallable(value) => IsObject(value) && HasMethod(value, "Call")

ts_runtime_decoratorAccess(key, kind, owner) {
    access := Map("has", has)
    if kind != "setter"
        access["get"] := get
    if kind == "field" || kind == "setter" || kind == "accessor"
        access["set"] := set
    return access

    has(receiver) {
        if owner
            return ts_runtime_privateHas(receiver, owner, key)
        if !IsObject(receiver) || ts_runtime_isNullish(receiver)
            throw TypeError("Class element access requires an object")
        return HasProp(receiver, key)
    }

    get(receiver) {
        if owner
            ts_runtime_privateReceiver(receiver, owner, key)
        descriptor := ts_runtime_classDescriptor(receiver, key)
        if descriptor && descriptor.HasOwnProp("Call")
            return ts_runtime_methodFunction(descriptor.Owner, descriptor.Call)
        return ts_runtime_classRead(receiver, key)
    }

    set(receiver, value) {
        if owner
            ts_runtime_privateReceiver(receiver, owner, key)
        receiver.%key% := value
        return ts_runtime_undefined()
    }
}

ts_runtime_defineAutoAccessor(home, key, backing) {
    ts_runtime_defineClassAccessor(home, key, "Get", get)
    ts_runtime_defineClassAccessor(home, key, "Set", set)

    get(receiver) {
        if !receiver.HasOwnProp(backing)
            throw TypeError("Receiver does not have the auto-accessor storage")
        return receiver.%backing%
    }

    set(receiver, value) {
        if !receiver.HasOwnProp(backing)
            throw TypeError("Receiver does not have the auto-accessor storage")
        receiver.%backing% := value
    }
}

ts_runtime_runDecorators(receiver, initializers, value := unset) {
    for initializer in initializers {
        if IsSet(value)
            value := ts_runtime_callWithReceiver(initializer, receiver, value)
        else
            ts_runtime_callWithReceiver(initializer, receiver)
    }
    return IsSet(value) ? value : ts_runtime_undefined()
}`
