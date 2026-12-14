export const errorRuntime = `class ts_runtime_AggregateError extends Error {
    __New(errors, message := unset, options := unset, extra*) {
        text := !IsSet(message) || message == ts_runtime_undefined() ? ""
            : ts_runtime_toString(ts_runtime_toPrimitive(message, "string"))
        super.__New(text, -1)
        if IsSet(options) && options is Map && options.Has("cause")
            this.DefineProp("Cause", {Value: options["cause"]})
        values := []
        iterator := ts_runtime_syncIterator(errors)
        Loop {
            result := iterator.Next()
            if ts_runtime_iteratorDone(result)
                break
            values.Push(ts_runtime_iteratorValue(result))
        }
        this.Errors := values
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
    if kind == ts_runtime_AggregateError
        return kind.Call(message ?? ts_runtime_undefined(), options?, extra*)
    text := !IsSet(message) || message == ts_runtime_undefined() ? ""
        : ts_runtime_toString(ts_runtime_toPrimitive(message, "string"))
    error := kind.Call(text, -1)
    if IsSet(options) && options is Map && options.Has("cause")
        error.DefineProp("Cause", {Value: options["cause"]})
    return error
}

ts_runtime_errorProperty(error, key) {
    if error is Map
        return ts_runtime_optionalField(error, key)
    if HasProp(error, "ts_runtime_errorFields") {
        member := error.ts_runtime_errorFields.Get(key, "")
        return member != "" && HasProp(error, member) ? error.%member% : ts_runtime_undefined()
    }
    if key == "name" {
        if ObjHasOwnProp(error, "JsName")
            return error.JsName
        switch Type(error) {
            case "TypeError": return "TypeError"
            case "UnsetError", "UnsetItemError": return "ReferenceError"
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
    else if key == "errors"
        member := "Errors"
    else
        member := key == "name" ? "JsName" : key == "message" ? "Message" : key == "cause" ? "Cause" : "Stack"
    error.%member% := value
    return value
}

ts_runtime_errorString(value) {
    if !(value is Error)
        return ts_runtime_toString(ts_runtime_toPrimitive(value, "string"))
    name := ts_runtime_errorProperty(value, "name")
    name := name == ts_runtime_undefined() ? "Error" : ts_runtime_toString(ts_runtime_toPrimitive(name, "string"))
    message := ts_runtime_errorProperty(value, "message")
    message := message == ts_runtime_undefined() ? "" : ts_runtime_toString(ts_runtime_toPrimitive(message, "string"))
    if name == ""
        return message
    if message == ""
        return name
    return name . ": " . message
}`
