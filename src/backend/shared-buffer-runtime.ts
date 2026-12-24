export const sharedBufferRuntime = `class ts_runtime_ByteBuffer {
    static PrepareConstructArguments(length := unset, options := unset, *) {
        size := ts_runtime_bufferIndex(length ?? ts_runtime_undefined())
        maximum := IsSet(options) && options is Map ? ts_runtime_optionalField(options, "maxByteLength") : ts_runtime_undefined()
        if maximum == ts_runtime_undefined()
            return [Float(size)]
        capacity := ts_runtime_bufferIndex(maximum)
        if size > capacity
            throw ts_runtime_RangeError("Buffer length exceeds maxByteLength")
        return [Float(size), Map("maxByteLength", Float(capacity))]
    }

    __New(args*) {
        bounds := ts_runtime_ByteBuffer.PrepareConstructArguments(args*)
        size := Integer(bounds[1])
        this.DynamicLength := bounds.Length == 2
        this.Capacity := this.DynamicLength ? Integer(bounds[2]["maxByteLength"]) : size
        if this.Capacity > ts_runtime_bufferAddressLimit()
            throw ts_runtime_RangeError("Buffer maximum exceeds address space")
        this.Storage := ts_runtime_allocateBuffer(size)
        this.Detached := false
    }

    ByteLength => Float(this.Storage.Size)
    MaxByteLength => this.Detached ? 0.0 : Float(this.Capacity)

    RequireAttached() {
        if this.Detached
            throw TypeError("Buffer has been detached")
    }
}

class ts_runtime_SharedArrayBuffer extends ts_runtime_ByteBuffer {
    ts_runtime_intrinsicPrototype() => ts_runtime_binaryIntrinsic("SharedArrayBuffer")["prototype"]
    Growable => this.DynamicLength
    Tag => "SharedArrayBuffer"
    ts_runtime_toStringMember() => "[object SharedArrayBuffer]"
}

class ts_runtime_ArrayBuffer extends ts_runtime_ByteBuffer {
    ts_runtime_intrinsicPrototype() => ts_runtime_binaryIntrinsic("ArrayBuffer")["prototype"]
    Resizable => this.DynamicLength
    Tag => "ArrayBuffer"
    ts_runtime_toStringMember() => "[object ArrayBuffer]"
}

ts_runtime_ByteBuffer_Slice(self, start := unset, finish := unset, extra*) {
    self.RequireAttached()
    length := self.Storage.Size
    first := IsSet(start) ? ts_runtime_relativeIndex(ts_runtime_toInteger(start), length) : 0
    last := IsSet(finish) && finish != ts_runtime_undefined()
        ? ts_runtime_relativeIndex(ts_runtime_toInteger(finish), length) : length
    count := Max(0, last - first)
    builtin := ts_runtime_binaryIntrinsic(self.Tag)
    result := ts_runtime_construct(ts_runtime_speciesConstructor(self, builtin), Float(count))
    if !(result is ts_runtime_ByteBuffer) || result.Tag != self.Tag ||
        result == self || result.Detached || result.Storage.Size < count
        throw TypeError("Incompatible buffer species result")
    self.RequireAttached()
    ts_runtime_copyBuffer(result.Storage, self.Storage, Min(count, Max(0, self.Storage.Size - first)), first)
    return result
}

ts_runtime_ByteBuffer_SetSize(self, size, growing) {
    if !self.DynamicLength
        throw TypeError("Buffer has a fixed length")
    self.RequireAttached()
    length := self.Storage.Size
    if size > self.Capacity || (growing && size < length)
        throw ts_runtime_RangeError("Invalid buffer resize")
    if size != length {
        storage := ts_runtime_allocateBuffer(size)
        ts_runtime_copyBuffer(storage, self.Storage, Min(size, length))
        self.Storage := storage
    }
    return ts_runtime_undefined()
}

ts_runtime_SharedArrayBuffer_Grow(self, length := unset, *) => ts_runtime_ByteBuffer_SetSize(self, ts_runtime_bufferIndex(length ?? ts_runtime_undefined()), true)

ts_runtime_ArrayBuffer_Resize(self, length := unset, *) => ts_runtime_ByteBuffer_SetSize(self, ts_runtime_bufferIndex(length ?? ts_runtime_undefined()), false)
ts_runtime_ArrayBuffer_Transfer(self, length := unset, *) => ts_runtime_ArrayBuffer_CopyAndDetach(self, false, length?)
ts_runtime_ArrayBuffer_TransferToFixedLength(self, length := unset, *) => ts_runtime_ArrayBuffer_CopyAndDetach(self, true, length?)

ts_runtime_ArrayBuffer_CopyAndDetach(self, fixed, length := unset) {
    size := !IsSet(length) || length == ts_runtime_undefined() ? self.Storage.Size : ts_runtime_bufferIndex(length)
    self.RequireAttached()
    result := self.DynamicLength && !fixed ? ts_runtime_ArrayBuffer(Float(size), Map("maxByteLength", Float(self.Capacity)))
        : ts_runtime_ArrayBuffer(Float(size))
    ts_runtime_copyBuffer(result.Storage, self.Storage, Min(size, self.Storage.Size))
    self.Storage := Buffer(0)
    self.Detached := true
    return result
}

ts_runtime_bufferAddressLimit() {
    static limit := 0
    if !limit {
        info := Buffer(48, 0)
        DllCall("GetSystemInfo", "Ptr", info)
        limit := NumGet(info, 8 + A_PtrSize, "UPtr") - NumGet(info, 8, "UPtr") + 1
    }
    return limit
}

ts_runtime_bufferIndex(value) {
    size := ts_runtime_toInteger(value)
    if size < 0 || size > 9007199254740991
        throw ts_runtime_RangeError("Invalid buffer length")
    return Integer(size)
}

ts_runtime_allocateBuffer(size) {
    try return Buffer(size, 0)
    catch MemoryError
        throw ts_runtime_RangeError("Could not allocate buffer")
}

ts_runtime_copyBuffer(target, source, count, offset := 0) {
    if count
        DllCall("ntdll\\RtlMoveMemory", "Ptr", target, "Ptr", source.Ptr + offset, "UPtr", count)
}`
