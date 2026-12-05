export const promiseMethodsRuntime = `ts_runtime_newPromise(executor := unset, *) {
    executor := executor ?? ts_runtime_undefined()
    if !IsObject(executor) || !HasMethod(executor, "Call") || executor is Class
        throw TypeError("Promise executor must be callable")
    promise := ts_runtime_Promise()
    try executor.Call(resolve, reject)
    catch Any as error
        promise.Reject(error)
    return promise

    resolve(value := unset, *) {
        promise.Resolve(IsSet(value) ? value : ts_runtime_undefined())
    }
    reject(value := unset, *) {
        promise.Reject(IsSet(value) ? value : ts_runtime_undefined())
    }
}

ts_runtime_promiseAll(source := unset, extra*) {
    return ts_runtime_collectPromises(IsSet(source) ? source : ts_runtime_undefined(), false)
}

ts_runtime_promiseAllSettled(source := unset, extra*) {
    return ts_runtime_collectPromises(IsSet(source) ? source : ts_runtime_undefined(), true)
}

ts_runtime_collectPromises(source, collectSettled) {
    promise := ts_runtime_Promise()
    values := []
    remaining := 1
    try {
        iterator := ts_runtime_syncIterator(source)
        Loop {
            item := iterator.Next()
            if ts_runtime_iteratorDone(item)
                break
            candidate := ts_runtime_iteratorValue(item)
            values.Push(ts_runtime_undefined())
            remaining += 1
            ts_runtime_promiseResolve(candidate).Subscribe(settle.Bind(values.Length))
        }
        remaining -= 1
        if !remaining
            promise.Resolve(values)
    } catch Any as error
        promise.Reject(error)
    return promise

    settle(index, state, value) {
        if state == 2 && !collectSettled {
            promise.Reject(value)
            return
        }
        values[index] := collectSettled
            ? state == 2 ? ts_runtime_RecordMap("status", "rejected", "reason", value)
                : ts_runtime_RecordMap("status", "fulfilled", "value", value)
            : value
        remaining -= 1
        if !remaining
            promise.Resolve(values)
    }
}

ts_runtime_promiseFinally(input, callback := unset) {
    if !IsSet(callback) || !IsObject(callback) || !HasMethod(callback, "Call")
        return ts_runtime_promiseThen(input)
    return ts_runtime_promiseThen(input, finish.Bind(false), finish.Bind(true))

    finish(rejected, value) {
        if callback is Class
            throw TypeError("A class constructor cannot be called as finally")
        cleanup := ts_runtime_promiseResolve(callback.Call())
        return ts_runtime_promiseThen(cleanup, preserve)

        preserve(*) {
            if rejected
                throw value
            return value
        }
    }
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
        if value is ts_runtime_Promise {
            if value == this
                this.Settle(2, TypeError("A promise cannot resolve to itself"))
            else
                ts_runtime_asyncQueue(adoptPromise)
            return
        }
        try callback := ts_runtime_getThen(value)
        catch Any as error {
            this.Settle(2, error)
            return
        }
        if !IsObject(callback) || !HasMethod(callback, "Call") {
            this.Settle(1, value)
            return
        }
        called := false
        ts_runtime_asyncQueue(invokeThen)

        adoptPromise() {
            value.Subscribe(ObjBindMethod(this, "Settle"))
        }

        invokeThen() {
            try {
                if callback is Class
                    throw TypeError("A class constructor cannot be called as then")
                callback.Call(accept, decline)
            } catch Any as error {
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

ts_runtime_getThen(value) {
    if value is Map
        return ts_runtime_bindRecordCall(value, "then", true)
    if !IsObject(value) || !HasProp(value, "ts_runtime_promiseThenMember")
        return ts_runtime_undefined()
    owner := value
    while !owner.HasOwnProp("ts_runtime_promiseThenMember")
        owner := ObjGetBase(owner)
    descriptor := owner.GetOwnPropDesc("ts_runtime_promiseThenMember")
    if descriptor.HasOwnProp("Value")
        return descriptor.Value
    if descriptor.HasOwnProp("Get")
        return descriptor.Get.Call(value)
    if descriptor.HasOwnProp("Call")
        return descriptor.Call.Bind(value)
    return ts_runtime_undefined()
}

ts_runtime_asyncQueue(job) {
    static jobs := []
    jobs.Push(job)
    if jobs.Length == 1
        SetTimer(drain, -1)

    drain() {
        while jobs.Length {
            callback := jobs.RemoveAt(1)
            callback.Call()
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
    value := IsSet(value) ? value : ts_runtime_undefined()
    if value is ts_runtime_Promise
        return value
    promise := ts_runtime_Promise()
    promise.Resolve(value)
    return promise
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

ts_runtime_promiseThen(input, fulfilled := 0, rejected := 0) {
    result := ts_runtime_Promise()
    input.Subscribe(onResult)
    return result

    onResult(state, value) {
        callback := state == 1 ? fulfilled : rejected
        if !IsObject(callback) || !HasMethod(callback, "Call") {
            result.Settle(state, value)
            return
        }
        try result.Resolve(callback.Call(value))
        catch Any as error
            result.Reject(error)
    }
}`
