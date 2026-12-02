export const iteratorRuntime = `ts_runtime_iteratorSymbol(kind) {
    static symbols := Map("iterator", Object(), "asyncIterator", Object(), "toPrimitive", Object())
    return symbols[kind]
}

ts_runtime_iteratorMethod(receiver, key, member) {
    if receiver is Map
        return ts_runtime_bindRecordCall(receiver, key, true)
    return HasMethod(receiver, member) ? ObjBindMethod(receiver, member) : ts_runtime_undefined()
}

ts_runtime_syncIterator(source) {
    if HasMethod(source, "Next")
        return source
    if Type(source) == "String"
        source := ts_runtime_stringItems(source)
    if source is Array
        return ts_runtime_ArrayIterator(source)
    factory := ts_runtime_iteratorMethod(source, ts_runtime_iteratorSymbol("iterator"), "ts_runtime_symbol_iterator")
    if ts_runtime_isNullish(factory)
        throw TypeError("Expected a synchronous iterable")
    return ts_runtime_ProtocolIterator(factory.Call())
}

ts_runtime_iteratorResult(value) {
    if !IsObject(value) || ts_runtime_isNullish(value) || Type(value) == "ts_runtime_BigInt"
        throw TypeError("An iterator method must return an object")
    return value
}

ts_runtime_iteratorDone(result) {
    if result is Map
        return result.Has("done") && ts_runtime_truthy(result["done"])
    return HasProp(result, "ts_runtime_iteratorDoneMember") && ts_runtime_truthy(result.ts_runtime_iteratorDoneMember)
}

ts_runtime_iteratorValue(result) {
    if result is Map
        return result.Has("value") ? result["value"] : ts_runtime_undefined()
    return HasProp(result, "ts_runtime_iteratorValueMember") ? result.ts_runtime_iteratorValueMember : ts_runtime_undefined()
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
    __New(source) {
        this.Source := source
        this.Index := 0
    }

    Next(*) {
        if this.Index >= this.Source.Length
            return this.Close()
        value := ts_runtime_arrayAt(this.Source, this.Index)
        this.Index += 1
        return Map("done", false, "value", value)
    }

    Close(value := unset) => Map("done", true, "value", IsSet(value) ? value : ts_runtime_undefined())

    Raise(*) {
        throw TypeError("The iterator does not provide a throw method")
    }
}

class ts_runtime_ProtocolIterator {
    __New(iterator) {
        if !IsObject(iterator)
            throw TypeError("An iterator factory must return an object")
        this.Iterator := iterator
        this.Advance := ts_runtime_iteratorMethod(iterator, "next", "ts_runtime_iteratorNext")
        if ts_runtime_isNullish(this.Advance) && HasMethod(iterator, "Next")
            this.Advance := ObjBindMethod(iterator, "Next")
    }

    Next(args*) => this.Normalize(this.Advance.Call(args*))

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
