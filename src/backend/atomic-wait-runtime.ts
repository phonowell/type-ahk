export const atomicWaitRuntime = `ts_runtime_agentCanSuspend(enabled := unset) {
    static allowed := true
    if IsSet(enabled)
        allowed := enabled
    return allowed
}

ts_runtime_atomicWait(method, view := unset, index := unset, expected := unset, timeout := unset, extra*) {
    if !IsSet(view) || (Type(view) != "ts_runtime_Int32Array" && Type(view) != "ts_runtime_BigInt64Array")
        throw TypeError("Atomics waits require Int32Array or BigInt64Array")
    shared := view.Buffer is ts_runtime_SharedArrayBuffer
    if method != "notify" && !shared
        throw TypeError("Atomics waits require a shared buffer")
    view.RequireValid()
    length := view.Count
    position := ts_runtime_bufferIndex(index ?? ts_runtime_undefined())
    if position >= length
        throw ts_runtime_RangeError("Invalid atomic index")
    offset := view.Offset + position * view.Width
    if method == "notify" {
        count := !IsSet(expected) || expected == ts_runtime_undefined() ? ts_runtime_numberConstant("positiveInfinity")
            : Max(0, ts_runtime_toInteger(expected))
        return shared ? ts_runtime_atomicNotify(view.Buffer, offset, count) : 0.0
    }
    if view.IsBigInteger()
        wanted := ts_runtime_bigIntWidth(true, 64.0, expected?)
    else
        wanted := Float(ts_runtime_int32(ts_runtime_toInteger(expected ?? ts_runtime_undefined())))
    duration := ts_runtime_toNumeric(timeout ?? ts_runtime_undefined())
    if !(duration is Float)
        throw TypeError("Atomics timeout must convert to a Number")
    if ts_runtime_numberIsNaN(duration)
        duration := ts_runtime_numberConstant("positiveInfinity")
    duration := Max(0, duration)
    asynchronous := method == "waitAsync"
    if !asynchronous && !ts_runtime_agentCanSuspend()
        throw TypeError("The current agent cannot suspend")
    prior := A_IsCritical
    Critical("On")
    try {
        if !ts_runtime_strictEqual(view.Read(position), wanted)
            result := "not-equal"
        else if duration == 0
            result := "timed-out"
        else
            waiter := ts_runtime_AtomicWaiter(view.Buffer, offset, duration, asynchronous)
    } finally {
        Critical(prior ? prior : "Off")
    }
    if !IsSet(waiter)
        return asynchronous ? ts_runtime_RecordMap("async", false, "value", result) : result
    if asynchronous
        return ts_runtime_RecordMap("async", true, "value", waiter.Promise)
    while waiter.Outcome == "" {
        prior := A_IsCritical
        Critical("On")
        try waiter.CheckTimeout()
        finally Critical(prior ? prior : "Off")
        if waiter.Outcome == ""
            Sleep(1)
    }
    return waiter.Outcome
}

ts_runtime_atomicWaiters() {
    static buffers := Map()
    return buffers
}

ts_runtime_atomicNotify(target, offset, count) {
    buffers := ts_runtime_atomicWaiters()
    prior := A_IsCritical
    Critical("On")
    try {
        if !buffers.Has(target) || !buffers[target].Has(offset)
            return 0.0
        pending := buffers[target][offset]
        notified := 0
        while pending.Length && notified < count {
            waiter := pending[1]
            if waiter.CheckTimeout()
                continue
            waiter.End("ok")
            notified++
        }
        return Float(notified)
    } finally {
        Critical(prior ? prior : "Off")
    }
}

class ts_runtime_AtomicWaiter {
    __New(target, offset, duration, asynchronous) {
        this.Buffer := target
        this.Offset := offset
        this.Outcome := ""
        this.Deadline := ts_runtime_numberIsFinite(duration) ? this.Now() + duration : duration
        this.Promise := asynchronous ? ts_runtime_Promise() : false
        buffers := ts_runtime_atomicWaiters()
        if !buffers.Has(target)
            buffers[target] := Map()
        locations := buffers[target]
        if !locations.Has(offset)
            locations[offset] := []
        locations[offset].Push(this)
        this.Timer := asynchronous && ts_runtime_numberIsFinite(duration) ? ObjBindMethod(this, "OnTimer") : false
        if this.Timer
            this.Schedule()
    }

    Now() => Float(DllCall("GetTickCount64", "UInt64"))

    Schedule() => SetTimer(this.Timer, -Max(1, Min(2147483647, Ceil(this.Deadline - this.Now()))))

    OnTimer() {
        prior := A_IsCritical
        Critical("On")
        try {
            if this.Outcome == "" && !this.CheckTimeout()
                this.Schedule()
        } finally {
            Critical(prior ? prior : "Off")
        }
    }

    CheckTimeout() {
        if this.Outcome != "" || this.Now() < this.Deadline
            return false
        this.End("timed-out")
        return true
    }

    End(outcome) {
        buffers := ts_runtime_atomicWaiters()
        locations := buffers[this.Buffer]
        pending := locations[this.Offset]
        for index, candidate in pending {
            if candidate == this {
                pending.RemoveAt(index)
                break
            }
        }
        if !pending.Length {
            locations.Delete(this.Offset)
            if !locations.Count
                buffers.Delete(this.Buffer)
        }
        this.Outcome := outcome
        if this.Timer {
            SetTimer(this.Timer, 0)
            this.Timer := false
        }
        if this.Promise
            this.Promise.Resolve(outcome)
    }
}`
