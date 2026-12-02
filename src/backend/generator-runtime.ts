export const generatorRuntime = {
  generator: `class ts_runtime_Generator {
    __New(start) {
        this.Step := start
        this.Active := false
        this.CloseStep := 0
    }

    Next(value := unset) {
        if this.Active
            throw TypeError("Generator is already running")
        if !IsObject(this.Step)
            return this.Done(ts_runtime_undefined())
        step := this.Step
        this.Step := 0
        this.CloseStep := 0
        this.Active := true
        try return ts_runtime_runContinuation(step.Call(this, IsSet(value) ? value : ts_runtime_undefined()))
        finally this.Active := false
    }

    Yield(resume, value, close := 0) {
        this.Step := resume
        this.CloseStep := close
        return Map("done", false, "value", value)
    }

    Done(value := unset) {
        this.Step := 0
        close := this.CloseStep
        this.CloseStep := 0
        if IsObject(close)
            close.Call()
        return Map("done", true, "value", IsSet(value) ? value : ts_runtime_undefined())
    }

    Raise(value := unset) {
        this.Done()
        throw IsSet(value) ? value : ts_runtime_undefined()
    }
}`,
  yieldFrom: `ts_runtime_yieldFrom(outer, source, resume) {
    if source is Array {
        index := 0
        return arrayStep(outer, ts_runtime_undefined())
    }
    return iteratorStep(outer, ts_runtime_undefined())

    arrayStep(frame, sent) {
        index += 1
        if index > source.Length
            return resume.Call(frame, ts_runtime_undefined())
        return frame.Yield(arrayStep, ts_runtime_arrayAt(source, index - 1))
    }

    iteratorStep(frame, sent) {
        result := source.Next(sent)
        if result["done"]
            return resume.Call(frame, result["value"])
        return frame.Yield(iteratorStep, result["value"], ObjBindMethod(source, "Done"))
    }
}`,
}
