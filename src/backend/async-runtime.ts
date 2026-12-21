export const promiseMethodsRuntime = `ts_runtime_isPromise(value) {
    return value is ts_runtime_Promise && ObjHasOwnProp(value, "State")
}

ts_runtime_newPromise(executor := unset, *) {
    promise := ts_runtime_Promise()
    ts_runtime_runPromiseExecutor(promise, executor ?? ts_runtime_undefined())
    return promise
}

ts_runtime_validatePromiseExecutor(executor := unset, *) {
    if !IsSet(executor) || ts_runtime_typeOf(executor) != "function"
        throw TypeError("Promise executor must be callable")
}

ts_runtime_runPromiseExecutor(promise, executor) {
    ts_runtime_validatePromiseExecutor(executor)
    capability := ts_runtime_nativePromiseCapability(promise)
    try ts_runtime_dynamicInvoke(executor, ts_runtime_undefined(), capability.Resolve, capability.Reject)
    catch Any as error
        capability.Reject.Call(error)
}

ts_runtime_nativePromiseCapability(promise) {
    return {Promise: promise, Resolve: ts_runtime_promiseResolver(resolve), Reject: ts_runtime_promiseResolver(reject)}

    resolve(value := unset, *) {
        promise.Resolve(value ?? ts_runtime_undefined())
        return ts_runtime_undefined()
    }
    reject(reason := unset, *) {
        promise.Reject(reason ?? ts_runtime_undefined())
        return ts_runtime_undefined()
    }
}

ts_runtime_promiseResolver(callback) => ts_runtime_IntrinsicFunction("", 1.0, callback)

ts_runtime_newPromiseCapability(constructor) {
    if constructor == ts_runtime_promiseIntrinsic()
        return ts_runtime_nativePromiseCapability(ts_runtime_Promise())
    resolve := ts_runtime_undefined()
    reject := ts_runtime_undefined()
    promise := ts_runtime_construct(constructor, ts_runtime_IntrinsicFunction("", 2.0, initialize))
    if ts_runtime_typeOf(resolve) != "function" || ts_runtime_typeOf(reject) != "function"
        throw TypeError("Promise capability requires callable resolvers")
    return {Promise: promise, Resolve: resolve, Reject: reject}

    initialize(onResolve := unset, onReject := unset, *) {
        if resolve != ts_runtime_undefined() || reject != ts_runtime_undefined()
            throw TypeError("Promise capability executor has already run")
        resolve := onResolve ?? ts_runtime_undefined()
        reject := onReject ?? ts_runtime_undefined()
        return ts_runtime_undefined()
    }
}

ts_runtime_resolvePromiseWith(constructor, value) {
    if !ts_runtime_isObjectValue(constructor)
        throw TypeError("Promise.resolve requires an object receiver")
    if ts_runtime_isPromise(value) && ts_runtime_dynamicRead(value, "constructor") == constructor
        return value
    capability := ts_runtime_newPromiseCapability(constructor)
    ts_runtime_dynamicInvoke(capability.Resolve, ts_runtime_undefined(), value)
    return capability.Promise
}`

export const asyncRuntime = `class ts_runtime_Promise {
    ts_runtime_intrinsicPrototype() => ts_runtime_promiseIntrinsic()["prototype"]

    __New() {
        this.State := 0
        this.Resolved := false
        this.Jobs := []
    }

    Subscribe(job) {
        if this.State
            ts_runtime_asyncQueue(job.Bind(this.State, this.Value))
        else
            this.Jobs.Push(job)
    }

    Resolve(value) {
        if this.Resolved
            return
        this.Resolved := true
        this.Adopt(value)
    }

    Adopt(value) {
        if value == this {
            this.Settle(2, TypeError("A promise cannot resolve to itself"))
            return
        }
        if !ts_runtime_isObjectValue(value) {
            this.Settle(1, value)
            return
        }
        try callback := ts_runtime_dynamicRead(value, "then")
        catch Any as error {
            this.Settle(2, error)
            return
        }
        if ts_runtime_typeOf(callback) != "function" {
            this.Settle(1, value)
            return
        }
        called := false
        ts_runtime_asyncQueue(invokeThen)

        invokeThen() {
            try ts_runtime_dynamicInvoke(callback, value, ts_runtime_promiseResolver(accept), ts_runtime_promiseResolver(decline))
            catch Any as error {
                decline(error)
            }
        }

        accept(resolution := unset, *) {
            if called
                return
            called := true
            this.Adopt(IsSet(resolution) ? resolution : ts_runtime_undefined())
        }

        decline(reason := unset, *) {
            if called
                return
            called := true
            this.Settle(2, IsSet(reason) ? reason : ts_runtime_undefined())
        }
    }

    Reject(error) {
        if !this.Resolved
            this.Settle(2, error)
    }

    Settle(state, value) {
        if this.State
            return
        this.Resolved := true
        this.State := state
        this.Value := value
        jobs := this.Jobs
        this.Jobs := []
        for job in jobs
            ts_runtime_asyncQueue(job.Bind(state, value))
    }
}

ts_runtime_asyncQueue(job := unset, boundary := unset) {
    static jobs := []
    static draining := false
    static entryComplete := false
    static completeJob := false
    if IsSet(boundary)
        completeJob := boundary
    if IsSet(job)
        jobs.Push(job)
    else
        entryComplete := true
    if entryComplete && !draining && jobs.Length && (!IsSet(job) || jobs.Length == 1)
        SetTimer(drain, -1)

    drain() {
        draining := true
        try {
            while jobs.Length {
                callback := jobs.RemoveAt(1)
                try callback.Call()
                finally {
                    if completeJob
                        completeJob.Call()
                }
            }
        } finally {
            draining := false
            if jobs.Length
                SetTimer(drain, -1)
        }
    }
}

ts_runtime_asyncRun(start) {
    promise := ts_runtime_Promise()
    ts_runtime_asyncResume(promise, start, promise)
    return promise
}

ts_runtime_asyncSuspended() {
    static sentinel := Object()
    return sentinel
}

ts_runtime_asyncResume(result, resume, values*) {
    try {
        completed := ts_runtime_runContinuation(resume.Call(values*))
        if !(completed == ts_runtime_asyncSuspended())
            result.Resolve(completed)
    } catch Any as error {
        result.Reject(error)
    }
}

ts_runtime_promiseResolve(value := unset, *) {
    return ts_runtime_resolvePromiseWith(ts_runtime_promiseIntrinsic(), value ?? ts_runtime_undefined())
}

ts_runtime_promiseReject(error := unset, *) {
    promise := ts_runtime_Promise()
    promise.Reject(IsSet(error) ? error : ts_runtime_undefined())
    return promise
}

ts_runtime_awaitValue(value, result, resume) {
    ts_runtime_promiseResolve(value).Subscribe(ts_runtime_asyncResume.Bind(result, resume))
    return ts_runtime_asyncSuspended()
}

ts_runtime_promiseThen(input, fulfilled := unset, rejected := unset, capability := unset) {
    fulfilled := fulfilled ?? ts_runtime_undefined()
    rejected := rejected ?? ts_runtime_undefined()
    capability := capability ?? ts_runtime_nativePromiseCapability(ts_runtime_Promise())
    input.Subscribe(onResult)
    return capability.Promise

    onResult(state, value) {
        callback := state == 1 ? fulfilled : rejected
        resolver := capability.Resolve
        if ts_runtime_typeOf(callback) == "function" {
            try value := ts_runtime_dynamicInvoke(callback, ts_runtime_undefined(), value)
            catch Any as error {
                resolver := capability.Reject
                value := error
            }
        } else if state == 2 {
            resolver := capability.Reject
        }
        ts_runtime_dynamicInvoke(resolver, ts_runtime_undefined(), value)
    }
}`
