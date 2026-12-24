export const errorRuntime = `class ts_runtime_AggregateError extends Error {
    __New(errors, message := unset, options := unset, extra*) {
        text := !IsSet(message) || message == ts_runtime_undefined() ? ""
            : ts_runtime_toString(ts_runtime_toPrimitive(message, "string"))
        super.__New(text, -1)
        ts_runtime_installErrorProperties(this, message?, options?)
        values := []
        iterator := ts_runtime_syncIterator(errors)
        Loop {
            result := iterator.Next()
            if ts_runtime_iteratorDone(result)
                break
            values.Push(ts_runtime_iteratorValue(result))
        }
        this.Errors := values
        ts_runtime_classStoreDescriptor(this, ts_runtime_classKey("errors"), ts_runtime_dataDescriptor(values, true, false))
    }
}

class ts_runtime_SuppressedError extends Error {
    __New(error := unset, suppressed := unset, message := unset, extra*) {
        text := !IsSet(message) || message == ts_runtime_undefined() ? ""
            : ts_runtime_toString(ts_runtime_toPrimitive(message, "string"))
        super.__New(text, -1)
        ts_runtime_installErrorProperties(this, message?)
        ts_runtime_classStoreDescriptor(this, ts_runtime_classKey("error"),
            ts_runtime_dataDescriptor(error ?? ts_runtime_undefined(), true, false))
        ts_runtime_classStoreDescriptor(this, ts_runtime_classKey("suppressed"),
            ts_runtime_dataDescriptor(suppressed ?? ts_runtime_undefined(), true, false))
    }
}

class ts_runtime_RangeError extends Error {
}
class ts_runtime_SyntaxError extends Error {
}
class ts_runtime_EvalError extends Error {
}
class ts_runtime_URIError extends Error {
}

ts_runtime_createError(kind, message := unset, options := unset, extra*) {
    if kind == ts_runtime_AggregateError || kind == ts_runtime_SuppressedError
        return kind.Call(message ?? ts_runtime_undefined(), options?, extra*)
    text := !IsSet(message) || message == ts_runtime_undefined() ? ""
        : ts_runtime_toString(ts_runtime_toPrimitive(message, "string"))
    error := kind.Call(text, -1)
    ts_runtime_installErrorProperties(error, message?, options?)
    return error
}

ts_runtime_installErrorProperties(error, message := unset, options := unset) {
    if IsSet(message) && message != ts_runtime_undefined()
        ts_runtime_classStoreDescriptor(error, ts_runtime_classKey("message"), ts_runtime_dataDescriptor(error.Message, true, false))
    if IsSet(options) && ts_runtime_isObjectValue(options) && ts_runtime_dynamicHas("cause", options) {
        cause := ts_runtime_dynamicRead(options, "cause")
        error.DefineProp("Cause", {Value: cause})
        ts_runtime_classStoreDescriptor(error, ts_runtime_classKey("cause"), ts_runtime_dataDescriptor(cause, true, false))
    }
}

ts_runtime_errorProperty(error, key) {
    if error is Map
        return ts_runtime_optionalField(error, key)
    if HasProp(error, "ts_runtime_errorFields") {
        member := error.ts_runtime_errorFields.Get(key, "")
        return member != "" && HasProp(error, member) ? error.%member% : ts_runtime_undefined()
    }
    member := ts_runtime_memberKey(key)
    if ts_runtime_classStoredDescriptor(error, member)
        return ts_runtime_readClassSlot(error, member)
    if ObjHasOwnProp(error, "ts_runtime_prototypeOverride") && key != "stack"
        return ts_runtime_overriddenProperty(error, key, error)
    if key == "name" {
        if ObjHasOwnProp(error, "JsName")
            return error.JsName
        switch Type(error) {
            case "TypeError": return "TypeError"
            case "UnsetError", "UnsetItemError": return "ReferenceError"
            case "ts_runtime_SuppressedError": return "SuppressedError"
            case "ts_runtime_AggregateError": return "AggregateError"
            case "ts_runtime_RangeError": return "RangeError"
            case "ts_runtime_SyntaxError": return "SyntaxError"
            case "ts_runtime_EvalError": return "EvalError"
            case "ts_runtime_URIError": return "URIError"
            default: return "Error"
        }
    }
    if key == "errors"
        return HasProp(error, "Errors") ? error.Errors : ts_runtime_undefined()
    member := key == "message" ? "Message" : key == "cause" ? "Cause" : "Stack"
    return HasProp(error, member) ? error.%member% : ts_runtime_undefined()
}

ts_runtime_errorSet(error, key, value) {
    if error is Map {
        error[key] := value
        return value
    }
    if HasProp(error, "ts_runtime_errorFields")
        member := error.ts_runtime_errorFields[key]
    else if ts_runtime_classStoredDescriptor(error, ts_runtime_memberKey(key)) ||
        ObjHasOwnProp(error, "ts_runtime_prototypeOverride")
        return ts_runtime_classWrite(error, ts_runtime_memberKey(key), value)
    else if key == "errors"
        member := "Errors"
    else
        member := key == "name" ? "JsName" : key == "message" ? "Message" : key == "cause" ? "Cause" : "Stack"
    error.%member% := value
    return value
}

ts_runtime_errorToString(value, *) {
    if !ts_runtime_isObjectValue(value)
        throw TypeError("Error.prototype.toString requires an object")
    name := ts_runtime_dynamicRead(value, "name")
    name := name == ts_runtime_undefined() ? "Error" : ts_runtime_toString(ts_runtime_toPrimitive(name, "string"))
    message := ts_runtime_dynamicRead(value, "message")
    message := message == ts_runtime_undefined() ? "" : ts_runtime_toString(ts_runtime_toPrimitive(message, "string"))
    if name == ""
        return message
    if message == ""
        return name
    return name . ": " . message
}`
