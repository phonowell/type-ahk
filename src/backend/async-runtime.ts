export const asyncRuntime = `class ts_runtime_Promise {
    __New() {
        this.State := 0
        this.Jobs := []
    }

    Subscribe(job) {
        if this.State
            ts_runtime_asyncQueue(job.Bind(this.State, this.Value))
        else
            this.Jobs.Push(job)
    }

    Resolve(value) {
        if this.State
            return
        if value is ts_runtime_Promise {
            if value == this {
                this.Reject(TypeError("A promise cannot resolve to itself"))
                return
            }
            value.Subscribe(ObjBindMethod(this, "Settle"))
        } else
            this.Settle(1, value)
    }

    Reject(error) {
        this.Settle(2, error)
    }

    Settle(state, value) {
        if this.State
            return
        this.State := state
        this.Value := value
        jobs := this.Jobs
        this.Jobs := []
        for job in jobs
            ts_runtime_asyncQueue(job.Bind(state, value))
    }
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

class ts_runtime_AsyncJump {
    __New(target) {
        this.Target := target
    }
}

ts_runtime_asyncResume(result, resume, value) {
    try {
        completed := resume.Call(value)
        while completed is ts_runtime_AsyncJump
            completed := completed.Target.Call()
        if !(completed == ts_runtime_asyncSuspended())
            result.Resolve(completed)
    } catch Any as error {
        result.Reject(error)
    }
}

ts_runtime_promiseResolve(value := unset) {
    value := IsSet(value) ? value : ts_runtime_undefined()
    if value is ts_runtime_Promise
        return value
    promise := ts_runtime_Promise()
    promise.Resolve(value)
    return promise
}

ts_runtime_promiseReject(error := unset) {
    promise := ts_runtime_Promise()
    promise.Reject(IsSet(error) ? error : ts_runtime_undefined())
    return promise
}

ts_runtime_awaitValue(value, result, resume) {
    ts_runtime_promiseResolve(value).Subscribe(onResult)
    return ts_runtime_asyncSuspended()

    onResult(state, value) {
        if state == 2 {
            result.Reject(value)
            return
        }
        ts_runtime_asyncResume(result, resume, value)
    }
}

ts_runtime_promiseThen(input, fulfilled := 0, rejected := 0) {
    result := ts_runtime_Promise()
    input.Subscribe(onResult)
    return result

    onResult(state, value) {
        callback := state == 1 ? fulfilled : rejected
        if !IsObject(callback) || ts_runtime_isNullish(callback) {
            result.Settle(state, value)
            return
        }
        try result.Resolve(callback.Call(value))
        catch Any as error
            result.Reject(error)
    }
}`
