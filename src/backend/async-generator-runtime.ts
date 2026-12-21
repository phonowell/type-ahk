export const asyncGeneratorRuntime = `class ts_runtime_AsyncGenerator {
    ts_runtime_intrinsicPrototype() => this.InstancePrototype

    __New(start, prototype := unset) {
        this.InstancePrototype := prototype ?? ts_runtime_generatorPrototype("AsyncGenerator")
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
                    if operation == 1 {
                        try ts_runtime_promiseResolve(request.Value).Subscribe(ObjBindMethod(this, "CompleteReturn"))
                        catch Any as error
                            this.Reject(error)
                    } else if operation == 2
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
            if operation == 1 {
                try return ts_runtime_awaitValue(value, this, unwrapReturn)
                catch Any as error
                    return resume.Call(frame, 2, error)
            }
            return resume.Call(frame, operation, value)
        }

        unwrapReturn(state, value) {
            return resume.Call(this, state == 1 ? 1 : 2, value)
        }
    }

    Publish(resume, value) {
        this.Step := resume
        this.Resolve(ts_runtime_createIteratorResult(value, false))
        return ts_runtime_asyncSuspended()
    }

    Finish(value) => ts_runtime_createIteratorResult(value, true)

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
    factory := ts_runtime_iteratorMethod(source, ts_runtime_wellKnownSymbol("asyncIterator"), "ts_runtime_symbol_asyncIterator")
    if !ts_runtime_isNullish(factory) {
        iterator := factory.Call()
        return iterator is ts_runtime_AsyncGenerator ? iterator : ts_runtime_AsyncProtocolIterator(iterator)
    }
    return ts_runtime_AsyncFromSync(ts_runtime_syncIterator(source))
}

ts_runtime_iteratorRequest(iterator, operation, value := unset) {
    if operation == 1
        return IsSet(value) ? iterator.Close(value) : iterator.Close()
    if operation == 2
        return IsSet(value) ? iterator.Raise(value) : iterator.Raise()
    return IsSet(value) ? iterator.Next(value) : iterator.Next()
}

class ts_runtime_AsyncFromSync {
    __New(source) {
        this.Source := source
    }

    Next(value := unset) => this.Request(0, value?)

    Close(value := unset) => this.Request(1, value?)

    Raise(value := unset) => this.Request(2, value?)

    Request(operation, value := unset) {
        try {
            result := ts_runtime_iteratorRequest(this.Source, operation, value?)
            done := ts_runtime_iteratorDone(result)
            item := ts_runtime_iteratorValue(result)
        } catch Any as error {
            return ts_runtime_promiseReject(error)
        }
        try promise := ts_runtime_promiseResolve(item)
        catch Any as error {
            if !done && operation != 1 {
                try this.Source.Close()
            }
            return ts_runtime_promiseReject(error)
        }
        return ts_runtime_promiseThen(promise, fulfilled, rejected)

        fulfilled(value) => ts_runtime_createIteratorResult(value, done)

        rejected(error) {
            if !done && operation != 1 {
                try this.Source.Close()
            }
            throw error
        }
    }

}

class ts_runtime_AsyncProtocolIterator extends ts_runtime_ProtocolIterator {
    Next(args*) {
        ; The consuming await validates the result. Chaining another then
        ; here would add a job and an observable constructor lookup.
        try return ts_runtime_dynamicInvoke(this.Advance, this.Iterator, args*)
        catch Any as error
            return ts_runtime_promiseReject(error)
    }

    Close(args*) {
        try return ts_runtime_promiseResolve(super.Close(args*))
        catch Any as error
            return ts_runtime_promiseReject(error)
    }

    Raise(args*) {
        try return super.Raise(args*)
        catch Any as error
            return ts_runtime_promiseReject(error)
    }

    Normalize(result) => ts_runtime_promiseThen(ts_runtime_promiseResolve(result), ts_runtime_iteratorResult)

    MissingThrow() {
        return ts_runtime_promiseThen(this.Close(), missing)

        missing(*) {
            throw TypeError("The iterator does not provide a throw method")
        }
    }
}

ts_runtime_asyncYieldFrom(frame, source, resume) {
    iterator := ts_runtime_asyncIterator(source)
    return step(frame, 0, ts_runtime_undefined())

    step(frame, operation, value) {
        if operation == 1 {
            try return ts_runtime_awaitValue(value, frame, returned)
            catch Any as error
                return resume.Call(frame, 2, error)
        }
        return request(frame, operation, value)

        returned(state, item) {
            if state == 2
                return request(frame, 2, item)
            if iterator is ts_runtime_AsyncProtocolIterator {
                try {
                    close := ts_runtime_iteratorMethod(iterator.Iterator, "return", "ts_runtime_iteratorReturn")
                    if ts_runtime_isNullish(close)
                        return ts_runtime_awaitValue(item, frame, complete)
                    return request(frame, 1, item, close)
                } catch Any as error
                    return resume.Call(frame, 2, error)
            }
            return request(frame, 1, item)
        }

        complete(state, item) => resume.Call(frame, state == 1 ? 1 : 2, item)
    }

    request(frame, operation, value, close := unset) {
        try result := IsSet(close) ? close.Call(value) : ts_runtime_iteratorRequest(iterator, operation, value)
        catch Any as error
            return resume.Call(frame, 2, error)
        return ts_runtime_awaitValue(result, frame, deliver)

        deliver(state, result) {
            if state == 2
                return resume.Call(frame, 2, result)
            try {
                ts_runtime_iteratorResult(result)
                done := ts_runtime_iteratorDone(result)
                item := ts_runtime_iteratorValue(result)
            } catch Any as error {
                return resume.Call(frame, 2, error)
            }
            return done ? resume.Call(frame, operation == 1 ? 1 : 0, item) : frame.Publish(step, item)
        }
    }
}`
