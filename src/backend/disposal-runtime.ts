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
}`
