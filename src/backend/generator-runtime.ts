export const generatorRuntime = {
  generator: `class ts_runtime_Generator {
    __New(start) {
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
        return Map("done", false, "value", value)
    }

    Finish(value) => Map("done", true, "value", value)
}`,
  yieldFrom: `ts_runtime_yieldFrom(outer, source, resume) {
    if source is Array {
        index := 0
        return arrayStep(outer, 0, ts_runtime_undefined())
    }
    return iteratorStep(outer, 0, ts_runtime_undefined())

    arrayStep(frame, operation, sent) {
        if operation == 2
            return resume.Call(frame, operation, TypeError("The iterator does not provide a throw method"))
        if operation == 1
            return resume.Call(frame, operation, sent)
        index += 1
        if index > source.Length
            return resume.Call(frame, 0, ts_runtime_undefined())
        return frame.Yield(arrayStep, ts_runtime_arrayAt(source, index - 1))
    }

    iteratorStep(frame, operation, sent) {
        try {
            if operation == 1
                result := source.Close(sent)
            else if operation == 2
                result := source.Raise(sent)
            else
                result := source.Next(sent)
        } catch Any as error {
            return resume.Call(frame, 2, error)
        }
        if result["done"]
            return resume.Call(frame, operation == 1 ? 1 : 0, result["value"])
        return frame.Yield(iteratorStep, result["value"])
    }
}`,
}
