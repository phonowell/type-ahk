export const iteratorRuntime = `ts_runtime_iteratorMethod(receiver, key, member) {
    method := ts_runtime_iteratorProperty(receiver, key, member)
    if ts_runtime_isNullish(method)
        return ts_runtime_undefined()
    if ts_runtime_typeOf(method) != "function"
        throw TypeError("Iterator method must be callable")
    return ts_runtime_bindReceiver(method, receiver)
}

ts_runtime_iteratorProperty(receiver, key, member) {
    if receiver is Map || receiver is Array || Type(receiver) == "String" ||
        receiver is ts_runtime_BoxedString || HasMethod(receiver, "ts_runtime_intrinsicPrototype")
        return ts_runtime_dynamicRead(receiver, key)
    if HasMethod(receiver, member) || HasProp(receiver, member)
        return ts_runtime_dynamicRead(receiver, key)
    return ts_runtime_undefined()
}

ts_runtime_syncIterator(source) {
    iterator := ts_runtime_trySyncIterator(source)
    if !IsObject(iterator)
        throw TypeError("Expected a synchronous iterable")
    return iterator
}

ts_runtime_trySyncIterator(source) {
    factory := ts_runtime_iteratorMethod(source, ts_runtime_wellKnownSymbol("iterator"), "ts_runtime_symbol_iterator")
    if ts_runtime_isNullish(factory)
        return false
    return ts_runtime_ProtocolIterator(factory.Call())
}

ts_runtime_iteratorResult(value) {
    if !ts_runtime_isObjectValue(value)
        throw TypeError("An iterator method must return an object")
    return value
}

ts_runtime_iteratorDone(result) {
    return ts_runtime_truthy(ts_runtime_dynamicRead(result, "done"))
}

ts_runtime_iteratorValue(result) {
    return ts_runtime_dynamicRead(result, "value")
}

ts_runtime_iterableToArray(source) {
    iterator := ts_runtime_syncIterator(source)
    values := []
    Loop {
        result := iterator.Next()
        if ts_runtime_iteratorDone(result)
            return values
        values.Push(ts_runtime_iteratorValue(result))
    }
}

class ts_runtime_ArrayIterator {
    __New(source, mode := "values") {
        this.Source := source
        this.Index := 0
        this.Mode := mode
        this.Finished := false
    }

    Next(*) {
        if this.Finished || this.Index >= ts_runtime_arrayLikeLength(this.Source) {
            this.Finished := true
            return this.Close()
        }
        index := this.Index
        this.Index += 1
        if this.Mode == "keys"
            value := Float(index)
        else {
            value := ts_runtime_arrayLikeGet(this.Source, index)
            if this.Mode == "entries"
                value := [Float(index), value]
        }
        return Map("done", false, "value", value)
    }

    ts_runtime_iteratorNext(*) => this.Next()
    ts_runtime_symbol_iterator(*) => this

    Close(value := unset) => Map("done", true, "value", IsSet(value) ? value : ts_runtime_undefined())

    Raise(*) {
        throw TypeError("The iterator does not provide a throw method")
    }
}

class ts_runtime_ProtocolIterator {
    __New(iterator) {
        ts_runtime_iteratorResult(iterator)
        this.Iterator := iterator
        method := ts_runtime_iteratorProperty(iterator, "next", "ts_runtime_iteratorNext")
        if method == ts_runtime_undefined() && !HasMethod(iterator, "ts_runtime_intrinsicPrototype") && HasMethod(iterator, "Next")
            method := ObjBindMethod(iterator, "Next")
        this.Advance := method
    }

    Next(args*) {
        return this.Normalize(ts_runtime_dynamicInvoke(this.Advance, this.Iterator, args*))
    }

    Close(args*) {
        callback := ts_runtime_iteratorMethod(this.Iterator, "return", "ts_runtime_iteratorReturn")
        if ts_runtime_isNullish(callback) && HasMethod(this.Iterator, "Close")
            callback := ObjBindMethod(this.Iterator, "Close")
        if ts_runtime_isNullish(callback)
            return Map("done", true, "value", args.Length ? args[1] : ts_runtime_undefined())
        return this.Normalize(callback.Call(args*))
    }

    Raise(args*) {
        callback := ts_runtime_iteratorMethod(this.Iterator, "throw", "ts_runtime_iteratorThrow")
        if ts_runtime_isNullish(callback) && HasMethod(this.Iterator, "Raise")
            callback := ObjBindMethod(this.Iterator, "Raise")
        if ts_runtime_isNullish(callback)
            return this.MissingThrow()
        return this.Normalize(callback.Call(args*))
    }

    Normalize(result) => ts_runtime_iteratorResult(result)

    MissingThrow() {
        this.Close()
        throw TypeError("The iterator does not provide a throw method")
    }
}`

export const patternIteratorRuntime = `ts_runtime_unpackIterable(source, consume) {
    cursor := ts_runtime_PatternIterator(source)
    try {
        consume.Call(cursor)
    } catch Any as error {
        cursor.Close(error)
    }
    cursor.Close()
}

class ts_runtime_PatternIterator {
    __New(source) {
        this.Iterator := ts_runtime_syncIterator(source)
        this.Done := false
    }

    Take() => this.Read(true)

    Skip() => this.Read(false)

    Read(readValue) {
        if !this.Done {
            ; Step, done and value failures leave the iterator completed for this pattern.
            this.Done := true
            result := this.Iterator.Next()
            if !ts_runtime_iteratorDone(result) {
                value := readValue ? ts_runtime_iteratorValue(result) : ts_runtime_undefined()
                this.Done := false
                return value
            }
        }
        return ts_runtime_undefined()
    }

    Rest() {
        values := []
        while !this.Done {
            value := this.Take()
            if !this.Done
                values.Push(value)
        }
        return values
    }

    Close(error := unset) {
        if IsSet(error) {
            try this.Close()
            catch Any {
            }
            throw error
        }
        if !this.Done {
            this.Done := true
            this.Iterator.Close()
        }
    }
}`
