export const disposalRuntime = `class ts_runtime_SuppressedError extends Error {
    __New(error, suppressed) {
        super.__New("An error was suppressed during disposal")
        this.Error := error
        this.Suppressed := suppressed
    }
}

ts_runtime_disposable(value) {
    if !ts_runtime_isNullish(value) && !HasMethod(value, "ts_dispose")
        throw TypeError("Expected a disposable resource")
    return value
}

ts_runtime_dispose(value, failed, prior) {
    if ts_runtime_isNullish(value)
        return
    try value.ts_dispose()
    catch Any as failure {
        if failed
            throw ts_runtime_SuppressedError(failure, prior)
        throw
    }
}

ts_runtime_registerResource(stack, value, async) {
    if ts_runtime_isNullish(value) {
        if async
            stack.Push({Method: 0, Kind: 1})
        return value
    }
    if async && HasMethod(value, "ts_async_dispose")
        stack.Push({Method: ObjBindMethod(value, "ts_async_dispose"), Kind: 1})
    else if HasMethod(value, "ts_dispose")
        stack.Push({Method: ObjBindMethod(value, "ts_dispose"), Kind: async ? 2 : 0})
    else
        throw TypeError("Expected a disposable resource")
    return value
}

ts_runtime_disposeStack(stack, pending, failed, prior) {
    while stack.Length {
        resource := stack.Pop()
        try resource.Method.Call()
        catch Any as error {
            prior := failed ? ts_runtime_SuppressedError(error, prior) : error
            failed := true
        }
    }
    if failed
        throw prior
    return pending
}`

export const asyncDisposalRuntime = `ts_runtime_disposeAsyncStack(stack, result, resume, failed, prior) {
    needsAwait := false
    hasAwaited := false
    return drain()

    drain() {
        while stack.Length {
            resource := stack[stack.Length]
            if resource.Kind == 0 && needsAwait && !hasAwaited {
                needsAwait := false
                return ts_runtime_awaitValue(ts_runtime_undefined(), result, afterWait)
            }
            stack.Pop()
            if !IsObject(resource.Method) {
                needsAwait := true
                continue
            }
            try value := resource.Method.Call()
            catch Any as error {
                if resource.Kind == 2 {
                    hasAwaited := true
                    return ts_runtime_awaitValue(ts_runtime_promiseReject(error), result, afterWait)
                }
                recordError(error)
                continue
            }
            if resource.Kind {
                hasAwaited := true
                return ts_runtime_awaitValue(resource.Kind == 2 ? ts_runtime_undefined() : value, result, afterWait)
            }
        }
        if needsAwait && !hasAwaited {
            needsAwait := false
            return ts_runtime_awaitValue(ts_runtime_undefined(), result, afterWait)
        }
        return resume.Call(failed, prior)
    }

    recordError(error) {
        prior := failed ? ts_runtime_SuppressedError(error, prior) : error
        failed := true
    }

    afterWait(state, value) {
        if state == 2
            recordError(value)
        return drain()
    }
}`
