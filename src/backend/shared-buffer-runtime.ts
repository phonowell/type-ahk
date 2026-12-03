export const sharedBufferRuntime = `class ts_runtime_SharedArrayBuffer {
    __New(length := unset) {
        size := IsSet(length) ? ts_runtime_toInteger(length) : 0
        if size < 0 || size > 9007199254740991
            throw ts_runtime_RangeError("Invalid SharedArrayBuffer length")
        try this.Storage := Buffer(Integer(size), 0)
        catch MemoryError
            throw ts_runtime_RangeError("Could not allocate SharedArrayBuffer")
    }

    ByteLength => Float(this.Storage.Size)

    Slice(start := unset, finish := unset, extra*) {
        length := this.Storage.Size
        first := IsSet(start) ? ts_runtime_relativeIndex(ts_runtime_toInteger(start), length) : 0
        last := IsSet(finish) && finish != ts_runtime_undefined()
            ? ts_runtime_relativeIndex(ts_runtime_toInteger(finish), length) : length
        count := Max(0, last - first)
        result := ts_runtime_SharedArrayBuffer(Float(count))
        if count
            DllCall("ntdll\\RtlMoveMemory", "Ptr", result.Storage, "Ptr", this.Storage.Ptr + first, "UPtr", count)
        return result
    }

    ts_runtime_toStringMember() => "[object SharedArrayBuffer]"
}`
