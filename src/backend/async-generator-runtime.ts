export const asyncGeneratorRuntime = `class ts_runtime_AsyncGenerator {
    __New(start) {
        this.Step := start
        this.Started := false
        this.Busy := false
        this.Draining := false
        this.Requests := []
    }

    Next(value := unset) => this.Enqueue(0, IsSet(value) ? value : ts_runtime_undefined())

    Close(value := unset) => this.Enqueue(1, IsSet(value) ? value : ts_runtime_undefined())

    Raise(value := unset) => this.Enqueue(2, IsSet(value) ? value : ts_runtime_undefined())

    Enqueue(operation, value) {
        promise := ts_runtime_Promise()
        this.Requests.Push({Operation: operation, Value: value, Promise: promise})
        this.Drain()
        return promise
    }

    Drain() {
        if this.Draining
            return
        this.Draining := true
        try {
            while !this.Busy && this.Requests.Length {
                this.Busy := true
                request := this.Requests[1]
                operation := request.Operation
                if !IsObject(this.Step) || (!this.Started && operation) {
                    this.Step := 0
                    if operation == 1
                        ts_runtime_promiseResolve(request.Value).Subscribe(ObjBindMethod(this, "CompleteReturn"))
                    else if operation == 2
                        this.Reject(request.Value)
                    else
                        this.Resolve(this.Finish(ts_runtime_undefined()))
                } else {
                    step := this.Step
                    this.Step := 0
                    this.Started := true
                    ts_runtime_asyncResume(this, step, this, operation, request.Value)
                }
            }
        } finally this.Draining := false
    }

    CompleteReturn(state, value) {
        if state == 1
            this.Resolve(this.Finish(value))
        else
            this.Reject(value)
    }

    Yield(resume, value) {
        return ts_runtime_awaitValue(value, this, deliver)

        deliver(state, value) {
            if state == 2
                return resume.Call(this, 2, value)
            return this.Publish(resumeYield, value)
        }

        resumeYield(frame, operation, value) {
            if operation == 1
                return ts_runtime_awaitValue(value, this, unwrapReturn)
            return resume.Call(frame, operation, value)
        }

        unwrapReturn(state, value) {
            return resume.Call(this, state == 1 ? 1 : 2, value)
        }
    }

    Publish(resume, value) {
        this.Step := resume
        this.Resolve(Map("done", false, "value", value))
        return ts_runtime_asyncSuspended()
    }

    Finish(value) => Map("done", true, "value", value)

    Resolve(result) => this.Settle(1, result)

    Reject(error) => this.Settle(2, error)

    Settle(state, value) {
        request := this.Requests.RemoveAt(1)
        request.Promise.Settle(state, value)
        this.Busy := false
        this.Drain()
    }
}

ts_runtime_asyncIterator(source) {
    if source is ts_runtime_AsyncGenerator
        return source
    if Type(source) == "String"
        source := ts_runtime_stringItems(source)
    return ts_runtime_AsyncFromSync(source)
}

ts_runtime_iteratorRequest(iterator, operation, value) {
    if operation == 1
        return iterator.Close(value)
    if operation == 2
        return iterator.Raise(value)
    return iterator.Next(value)
}

class ts_runtime_AsyncFromSync {
    __New(source) {
        this.Source := source
        this.Index := 0
    }

    Next(value := unset) => this.Request(0, IsSet(value) ? value : ts_runtime_undefined())

    Close(value := unset) => this.Request(1, IsSet(value) ? value : ts_runtime_undefined())

    Raise(value := unset) => this.Request(2, IsSet(value) ? value : ts_runtime_undefined())

    Request(operation, value) {
        try result := this.Read(operation, value)
        catch Any as error
            return ts_runtime_promiseReject(error)
        done := result["done"]
        return ts_runtime_promiseThen(ts_runtime_promiseResolve(result["value"]), fulfilled, rejected)

        fulfilled(value) => Map("done", done, "value", value)

        rejected(error) {
            if !done && operation != 1 {
                try this.Read(1, ts_runtime_undefined())
            }
            throw error
        }
    }

    Read(operation, value) {
        source := this.Source
        if !(source is Array)
            return ts_runtime_iteratorRequest(source, operation, value)
        if operation == 2
            throw TypeError("The iterator does not provide a throw method")
        if operation == 1
            return Map("done", true, "value", value)
        index := this.Index
        if index >= source.Length
            return Map("done", true, "value", ts_runtime_undefined())
        this.Index += 1
        return Map("done", false, "value", ts_runtime_arrayAt(source, index))
    }
}

ts_runtime_asyncYieldFrom(frame, source, resume) {
    iterator := ts_runtime_asyncIterator(source)
    return step(frame, 0, ts_runtime_undefined())

    step(frame, operation, value) {
        result := ts_runtime_iteratorRequest(iterator, operation, value)
        return ts_runtime_awaitValue(result, frame, deliver)

        deliver(state, result) {
            if state == 2
                return resume.Call(frame, 2, result)
            if result["done"]
                return resume.Call(frame, operation == 1 ? 1 : 0, result["value"])
            return frame.Publish(step, result["value"])
        }
    }
}`
