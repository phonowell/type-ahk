export const generatorRuntime = {
  generator: `class ts_runtime_Generator {
    ts_runtime_intrinsicPrototype() => this.InstancePrototype

    __New(start, prototype := unset) {
        this.InstancePrototype := prototype ?? ts_runtime_generatorPrototype("Generator")
        this.Step := start
        this.Active := false
        this.Started := false
    }

    Next(value := unset) => this.Resume(0, IsSet(value) ? value : ts_runtime_undefined())

    Close(value := unset) => this.Resume(1, IsSet(value) ? value : ts_runtime_undefined())

    Raise(value := unset) => this.Resume(2, IsSet(value) ? value : ts_runtime_undefined())

    Resume(operation, value) {
        if this.Active
            throw TypeError("Generator is already running")
        if !IsObject(this.Step) || (!this.Started && operation) {
            this.Step := 0
            if operation == 2
                throw value
            return this.Finish(operation == 1 ? value : ts_runtime_undefined())
        }
        step := this.Step
        this.Step := 0
        this.Started := true
        this.Active := true
        try return ts_runtime_runContinuation(step.Call(this, operation, value))
        finally this.Active := false
    }

    Yield(resume, value) {
        this.Step := resume
        return ts_runtime_createIteratorResult(value, false)
    }

    Finish(value) => ts_runtime_createIteratorResult(value, true)
}`,
  yieldFrom: `ts_runtime_yieldFrom(outer, source, resume) {
    source := ts_runtime_syncIterator(source)
    return iteratorStep(outer, 0, ts_runtime_undefined())

    iteratorStep(frame, operation, sent) {
        try {
            if operation == 1
                result := source.Close(sent)
            else if operation == 2
                result := source.Raise(sent)
            else
                result := source.Next(sent)
            if !ts_runtime_iteratorDone(result) {
                frame.Step := iteratorStep
                return result
            }
            value := ts_runtime_iteratorValue(result)
        } catch Any as error {
            return resume.Call(frame, 2, error)
        }
        return resume.Call(frame, operation == 1 ? 1 : 0, value)
    }
}`,
}
