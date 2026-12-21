export const recordRuntime = {
  recordMap: `class ts_runtime_RecordMap extends Map {
    __New(pairs*) {
        this.Order := []
        this.Accessors := Map()
        this.Attributes := Map()
        this.PrototypeLink := 0
        this.Extensible := true
        Loop pairs.Length // 2 {
            index := A_Index * 2 - 1
            this.SetData(pairs[index], pairs[index + 1])
        }
    }

    __Item[key] {
        get {
            return this.ReadProperty(key, this)
        }
        set {
            if !this.TrySet(key, value, this)
                throw TypeError("Cannot assign to record property")
        }
    }

    GetPrototype() => this.PrototypeLink == 0 ? ts_runtime_objectPrototype() : this.PrototypeLink

    ReadProperty(key, receiver) {
        static missing := {}
        value := super.Get(key, missing)
        if value != missing
            return value
        owner := this.FindOwner(key)
        if !owner
            return ts_runtime_undefined()
        return ts_runtime_readPropertyFrom(owner, key, receiver)
    }

    FindOwner(key, writing := false) {
        owner := this
        while ts_runtime_isObjectValue(owner) {
            if Type(owner) == "ts_runtime_Proxy"
                return owner
            if owner is ts_runtime_RecordMap {
                if owner.HasOwnKey(key)
                    return owner
                owner := owner.GetPrototype()
            } else {
                if HasProp(owner, "ts_runtime_jsTypedArrayName") && ts_runtime_canonicalTypedIndex(key, &index)
                    return writing || ts_runtime_validTypedIndex(owner, index) ? owner : false
                if ts_runtime_ownPropertyDescriptor(owner, key)
                    return owner
                owner := ts_runtime_objectGetPrototype(owner)
            }
        }
        return false
    }

    ReadOwn(key, receiver) {
        if this.Accessors.Has(key) {
            getter := this.Accessors[key].Get
            return getter == ts_runtime_undefined() ? getter : ts_runtime_callWithReceiver(getter, receiver)
        }
        return super[key]
    }

    TrySet(key, value, receiver) {
        ; An existing own data slot needs neither prototype traversal nor
        ; insertion bookkeeping. Accessors live outside the native Map.
        if receiver == this && super.Has(key) {
            if this.Attributes.Has(key) && !this.Attributes[key].Writable
                return false
            super[key] := value
            return true
        }
        owner := this.FindOwner(key, true)
        if owner {
            if HasProp(owner, "ts_runtime_jsTypedArrayName") && ts_runtime_canonicalTypedIndex(key, &index)
                return ts_runtime_typedIndexSet(owner, index, value, receiver)
            if Type(owner) == "ts_runtime_Proxy"
                return owner.TrySet(key, value, receiver)
            setter := ts_runtime_inheritedSetter(owner, key)
            if IsObject(setter) {
                ts_runtime_dynamicInvoke(setter, receiver, value)
                return true
            }
            if !setter
                return false
        }
        if !(receiver is ts_runtime_RecordMap) || Type(receiver) == "ts_runtime_Proxy" || Type(receiver) == "ts_runtime_ModuleNamespace"
            return ts_runtime_reflectSetOther(receiver, key, value)
        if receiver.HasOwnKey(key) {
            if receiver.Accessors.Has(key) || receiver.Attributes.Has(key) && !receiver.Attributes[key].Writable
                return false
        } else if !receiver.Extensible {
            return false
        }
        receiver.SetData(key, value)
        return true
    }

    Has(key) {
        if super.Has(key)
            return true
        owner := this.FindOwner(key)
        return Type(owner) == "ts_runtime_Proxy" ? owner.Has(key) : !!owner
    }

    HasOwnKey(key) {
        return this.Accessors.Has(key) || super.Has(key)
    }

    SetData(key, value) {
        this.NoteIndexedProperty(key)
        if this.Accessors.Has(key)
            this.Accessors.Delete(key)
        else if !super.Has(key)
            this.Order.Push(key)
        super[key] := value
    }

    SetAccessor(key, kind, callback) {
        this.NoteIndexedProperty(key)
        if !this.HasOwnKey(key)
            this.Order.Push(key)
        if super.Has(key)
            super.Delete(key)
        undefined := ts_runtime_undefined()
        if !this.Accessors.Has(key)
            this.Accessors[key] := {Get: undefined, Set: undefined}
        descriptor := this.Accessors[key]
        method := ts_runtime_receiverFunction(callback)
        if kind == "get"
            descriptor.Get := method
        else
            descriptor.Set := method
    }

    IsEnumerable(key) => !this.Attributes.Has(key) || this.Attributes[key].Enumerable

    OwnDescriptor(key) {
        if !this.HasOwnKey(key)
            return false
        flags := this.Attributes.Has(key) ? this.Attributes[key]
            : {Configurable: true, Enumerable: true, Writable: true}
        if this.Accessors.Has(key) {
            access := this.Accessors[key]
            descriptor := Map("get", access.Get, "set", access.Set)
        } else
            descriptor := Map("value", this.ReadOwn(key, this), "writable", flags.Writable)
        descriptor["enumerable"] := flags.Enumerable
        descriptor["configurable"] := flags.Configurable
        return descriptor
    }

    StoreDescriptor(key, descriptor) {
        if descriptor.Has("get") {
            this.NoteIndexedProperty(key)
            if !this.HasOwnKey(key)
                this.Order.Push(key)
            if super.Has(key)
                super.Delete(key)
            this.Accessors[key] := {Get: descriptor["get"], Set: descriptor["set"]}
        } else
            this.SetData(key, descriptor["value"])
        this.Attributes[key] := {Configurable: descriptor["configurable"], Enumerable: descriptor["enumerable"],
            Writable: descriptor.Has("writable") && descriptor["writable"]}
    }

    NoteIndexedProperty(key) {
        if !ObjHasOwnProp(this, "ArrayIndexWritesObserved") || Type(key) != "String"
            return
        index := ts_runtime_arrayKey(key)
        if !index
            return
        this.ArrayIndexWritesObserved := true
        if this == ts_runtime_builtInPrototype("Array") && index > super["length"] {
            if !this.Attributes["length"].Writable
                throw TypeError("Cannot extend the array prototype")
            super["length"] := Float(index)
        }
    }

    Delete(key) {
        if this.Attributes.Has(key) {
            if !this.Attributes[key].Configurable
                throw TypeError("A nonconfigurable property cannot be deleted")
            this.Attributes.Delete(key)
        }
        for index, item in this.Order {
            if item == key {
                this.Order.RemoveAt(index)
                break
            }
        }
        return this.Accessors.Has(key) ? this.Accessors.Delete(key) : super.Delete(key)
    }

    Clone(excluded := unset) {
        clone := ts_runtime_RecordMap()
        for key in ts_runtime_ownRecordKeys(this, true) {
            if this.HasOwnKey(key) && this.IsEnumerable(key) && !(IsSet(excluded) && excluded.Has(key))
                clone.SetData(key, this.ReadOwn(key, this))
        }
        return clone
    }
}

ts_runtime_objectPrototype() {
    static root := ts_runtime_createObjectPrototype()
    return root
}

ts_runtime_createObjectPrototype() {
    root := ts_runtime_RecordMap()
    root.PrototypeLink := ts_runtime_null()
    root.ArrayIndexWritesObserved := false
    ts_runtime_installObjectPrototype(root)
    root.ts_runtime_objectConstructor := ts_runtime_newObjectIntrinsic(root)
    return root
}

ts_runtime_recordHasOwnProperty(receiver, key := unset, extra*) {
    return !!ts_runtime_ownPropertyDescriptor(receiver, ts_runtime_propertyKey(key ?? ts_runtime_undefined()))
}

ts_runtime_ownRecordKeys(record, symbols := false) {
    if Type(record) == "ts_runtime_Proxy" {
        keys := record.Operation("ownKeys")
        if symbols
            return keys
        strings := []
        for key in keys {
            if Type(key) == "String"
                strings.Push(key)
        }
        return strings
    }
    if HasProp(record, "LexicalKeys") {
        if symbols
            return record.Order.Clone()
        strings := []
        for key in record.Order {
            if Type(key) == "String"
                strings.Push(key)
        }
        return strings
    }
    indices := ""
    rest := []
    symbolKeys := []
    for key in record.Order {
        if IsObject(key) {
            if symbols
                symbolKeys.Push(key)
            continue
        }
        if RegExMatch(key, "^(0|[1-9][0-9]{0,9})$") && Integer(key) < 4294967295
            indices .= key . Chr(10)
        else
            rest.Push(key)
    }
    result := []
    sorted := Sort(RTrim(indices, Chr(10)), "N")
    if sorted != ""
        result.Push(StrSplit(sorted, Chr(10))*)
    result.Push(rest*)
    result.Push(symbolKeys*)
    return result
}`,
  recordKeys: `ts_runtime_recordKeys(record) {
    result := []
    for key in ts_runtime_ownRecordKeys(record) {
        if record.IsEnumerable(key)
            result.Push(key)
    }
    return result
}`,
  recordSpread: `ts_runtime_recordSpread(records*) {
    result := ts_runtime_RecordMap()
    for record in records {
        for key in record.Order
            result.SetData(key, record[key])
    }
    return result
}

ts_runtime_recordSnapshot(value) {
    return ts_runtime_recordSpreadInto(ts_runtime_RecordMap(), value)
}`,
  recordDelete: `ts_runtime_recordDelete(record, key) {
    if Type(record) == "ts_runtime_Proxy" {
        if !record.Operation("deleteProperty", key)
            throw TypeError("Cannot delete a proxy property")
        return true
    }
    if HasMethod(record, "HasOwnKey") ? record.HasOwnKey(key) : record.Has(key)
        record.Delete(key)
    return true
}`,
  recordHas: `ts_runtime_recordHas(key, record) {
    return record.Has(key)
}`,
  recordSpreadInto: `ts_runtime_recordSpreadInto(target, source) {
    if source is ts_runtime_RecordMap {
        for key in ts_runtime_ownRecordKeys(source, true) {
            if ts_runtime_ownEnumerable(source, key)
                target.SetData(key, source.ReadOwn(key, source))
        }
    } else if source is Array {
        Loop source.Length {
            if source.Has(A_Index)
                target.SetData(String(A_Index - 1), source[A_Index])
        }
        ts_runtime_copyClassFields(target, source)
    } else if Type(source) == "String" {
        Loop StrLen(source)
            target.SetData(String(A_Index - 1), SubStr(source, A_Index, 1))
    } else if ts_runtime_isObjectValue(source) {
        ts_runtime_copyClassFields(target, source)
    }
    return target
}

ts_runtime_copyClassFields(target, source) {
    members := ts_runtime_classOwnKeys(source)
    for key in ts_runtime_ownRecordKeys(members, true) {
        member := members[key]
        target.SetData(key, source.%member%)
    }
}

ts_runtime_classOwnKeys(source, includeNonEnumerable := false) {
    names := ts_runtime_classNameTable()
    order := []
    tracked := Map()
    if ObjHasOwnProp(source, "ts_runtime_fieldOrder") {
        order := source.ts_runtime_fieldOrder.Order.Clone()
        tracked := source.ts_runtime_fieldOrder.Keys
    }
    for member in ObjOwnProps(source) {
        if !tracked.Has(member)
            order.Push(member)
    }
    keys := ts_runtime_RecordMap()
    for member in order {
        if !ObjHasOwnProp(source, member)
            continue
        descriptor := source.GetOwnPropDesc(member)
        stored := ts_runtime_classStoredDescriptor(source, member)
        enumerable := stored ? stored["enumerable"] : descriptor.HasOwnProp("Value") &&
            !(member == "ts_runtime_constructorMember" && ObjHasOwnProp(source, "ts_runtime_classPrototype"))
        if !enumerable && !includeNonEnumerable
            continue
        if names.Has(member)
            keys.SetData(names[member], member)
        else if SubStr(member, 1, 18) == "ts_runtime_symbol_"
            keys.SetData(ts_runtime_wellKnownSymbol(SubStr(member, 19)), member)
        else if member == "ts_dispose" || member == "ts_async_dispose"
            keys.SetData(ts_runtime_wellKnownSymbol(member == "ts_dispose" ? "dispose" : "asyncDispose"), member)
    }
    return keys
}

ts_runtime_classStaticNames() {
    names := Map()
    for key, member in ts_runtime_classKeys()
        names[member] := key
    return names
}`,
  recordCall: `class ts_runtime_RecordMethod {
    __New(callback) {
        this.Method := callback
    }

    Call(args*) {
        return this.Method.Call(ts_runtime_undefined(), args*)
    }
}

ts_runtime_bindRecordCall(receiver, key, optional := false) {
    if optional && Type(receiver) != "ts_runtime_Proxy" && !receiver.Has(key)
        return ts_runtime_undefined()
    return ts_runtime_bindReceiver(receiver[key], receiver)
}`,
}
