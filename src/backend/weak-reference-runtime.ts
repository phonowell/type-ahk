export const weakReferenceRuntime = `ts_runtime_weakReferenceIntrinsic(kind) {
    static constructors := Map()
    if constructors.Has(kind)
        return constructors[kind]
    prototype := ts_runtime_RecordMap()
    body := kind == "WeakRef" ? ts_runtime_newWeakRef : ts_runtime_newFinalizationRegistry
    constructor := ts_runtime_IntrinsicFunction(kind, 1.0, ts_runtime_weakRequiresNew, body)
    constructors[kind] := constructor
    ts_runtime_intrinsicProperty(constructor, "prototype", prototype, false, false)
    ts_runtime_intrinsicProperty(prototype, "constructor", constructor, true, true)
    ts_runtime_intrinsicProperty(prototype, ts_runtime_wellKnownSymbol("toStringTag"), kind, false, true)
    if kind == "WeakRef"
        ts_runtime_installWeakMethod(prototype, "deref", 0.0, ts_runtime_weakDeref)
    else {
        ts_runtime_installWeakMethod(prototype, "register", 2.0, ts_runtime_finalizationRegister)
        ts_runtime_installWeakMethod(prototype, "unregister", 1.0, ts_runtime_finalizationUnregister)
    }
    return constructor
}

ts_runtime_installWeakMethod(prototype, key, length, callback) {
    ts_runtime_intrinsicProperty(prototype, key, ts_runtime_IntrinsicFunction(key, length, callback, false, true), true, true)
}

ts_runtime_weakRequiresNew(*) {
    throw TypeError("Weak reference constructors require new")
}

ts_runtime_weakKeepAlive(value := unset) {
    static kept := Map()
    if IsSet(value) {
        kept[value] := true
        return value
    }
    kept := Map()
}

ts_runtime_completeWeakJob(*) {
    ts_runtime_weakKeepAlive()
}

ts_runtime_weakShuttingDown(stop := false) {
    static stopped := false
    if stop
        stopped := true
    return stopped
}

ts_runtime_weakShutdown(*) {
    ts_runtime_weakShuttingDown(true)
    return 0
}

class ts_runtime_WeakTargetState {
    __New(pointer, retained := false) {
        this.Pointer := pointer
        this.Retained := retained
        this.Watchers := Map()
    }

    Read() {
        if this.Retained
            return this.Retained
        prior := A_IsCritical
        Critical("On")
        try return this.Pointer ? ObjFromPtrAddRef(this.Pointer) : ts_runtime_undefined()
        finally Critical(prior ? prior : "Off")
    }
}

ts_runtime_weakTarget(value) {
    static shutdownHook := OnExit(ts_runtime_weakShutdown)
    if !(value is Object) || ObjHasOwnProp(value, "__Class")
        return ts_runtime_WeakTargetState(0, value)
    prior := A_IsCritical
    Critical("On")
    try {
        pointer := ObjPtr(value)
        if ObjHasOwnProp(value, "ts_runtime_weakTargetState") && value.ts_runtime_weakTargetState.Pointer == pointer
            return value.ts_runtime_weakTargetState
        if HasMethod(value, "__Delete")
            return ts_runtime_WeakTargetState(0, value)
        state := ts_runtime_WeakTargetState(pointer)
        value.DefineProp("ts_runtime_weakTargetState", {Value: state})
        value.DefineProp("__Delete", {Call: ts_runtime_releaseWeakTarget})
        return state
    } finally Critical(prior ? prior : "Off")
}

ts_runtime_releaseWeakTarget(value, *) {
    if !ObjHasOwnProp(value, "ts_runtime_weakTargetState")
        return
    state := value.ts_runtime_weakTargetState
    if state.Pointer != ObjPtr(value)
        return
    ; Invalidate before AutoHotkey releases the object's fields.
    state.Pointer := 0
    watchers := state.Watchers
    state.Watchers := Map()
    if !ts_runtime_weakShuttingDown() && watchers.Count
        ts_runtime_asyncQueue(ts_runtime_runFinalizers.Bind(watchers))
}

ts_runtime_runFinalizers(watchers) {
    for id, observer in watchers {
        registry := observer.Read()
        if registry != ts_runtime_undefined() && registry.Cells.Has(id) {
            cell := registry.Cells.Delete(id)
            ts_runtime_dynamicInvoke(registry.Cleanup, ts_runtime_undefined(), cell.Held)
        }
    }
}

class ts_runtime_WeakRefObject extends ts_runtime_RecordMap {
    __New(prototype, target) {
        super.__New()
        this.PrototypeLink := prototype
        this.Target := target
    }
}

ts_runtime_newWeakRef(target := unset, *) {
    target := target ?? ts_runtime_undefined()
    if !ts_runtime_canBeHeldWeakly(target)
        throw TypeError("Invalid WeakRef target")
    reference := ts_runtime_WeakRefObject(ts_runtime_weakReferenceIntrinsic("WeakRef")["prototype"],
        ts_runtime_weakTarget(target))
    ts_runtime_weakKeepAlive(target)
    return reference
}

ts_runtime_weakDeref(receiver, *) {
    if !(receiver is ts_runtime_WeakRefObject)
        throw TypeError("WeakRef.deref requires a WeakRef")
    value := receiver.Target.Read()
    if value != ts_runtime_undefined()
        ts_runtime_weakKeepAlive(value)
    return value
}

class ts_runtime_FinalizationRegistryObject extends ts_runtime_RecordMap {
    __New(prototype, callback) {
        super.__New()
        this.PrototypeLink := prototype
        this.Cleanup := callback
        this.Cells := Map()
    }
}

ts_runtime_newFinalizationRegistry(callback := unset, *) {
    if !IsSet(callback) || ts_runtime_typeOf(callback) != "function"
        throw TypeError("A finalization callback must be callable")
    return ts_runtime_FinalizationRegistryObject(ts_runtime_weakReferenceIntrinsic("FinalizationRegistry")["prototype"], callback)
}

ts_runtime_finalizationRegister(receiver, target := unset, held := unset, token := unset, *) {
    if !(receiver is ts_runtime_FinalizationRegistryObject)
        throw TypeError("FinalizationRegistry.register requires a FinalizationRegistry")
    undefined := ts_runtime_undefined()
    target := target ?? undefined
    held := held ?? undefined
    token := token ?? undefined
    if !ts_runtime_canBeHeldWeakly(target) || ts_runtime_sameValue(held, target)
        throw TypeError("Invalid finalization target or held value")
    if token != undefined && !ts_runtime_canBeHeldWeakly(token)
        throw TypeError("Invalid finalization unregister token")
    static next := 0
    id := ++next
    state := ts_runtime_weakTarget(target)
    observer := ts_runtime_weakTarget(receiver)
    receiver.Cells[id] := {Target: state, Held: held, Token: token == undefined ? false : ts_runtime_weakTarget(token)}
    state.Watchers[id] := observer
    return undefined
}

ts_runtime_finalizationUnregister(receiver, token := unset, *) {
    if !(receiver is ts_runtime_FinalizationRegistryObject)
        throw TypeError("FinalizationRegistry.unregister requires a FinalizationRegistry")
    token := token ?? ts_runtime_undefined()
    if !ts_runtime_canBeHeldWeakly(token)
        throw TypeError("Invalid finalization unregister token")
    removed := false
    for id, cell in receiver.Cells.Clone() {
        if cell.Token && cell.Token.Read() == token {
            receiver.Cells.Delete(id)
            if cell.Target.Watchers.Has(id)
                cell.Target.Watchers.Delete(id)
            removed := true
        }
    }
    return removed
}`
