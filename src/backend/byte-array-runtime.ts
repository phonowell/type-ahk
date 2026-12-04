export const byteArrayRuntime = `class ts_runtime_Uint8Array {
    __New(source := unset, byteOffset := unset, length := unset) {
        if IsSet(source) && source is ts_runtime_ByteBuffer {
            offset := IsSet(byteOffset) ? ts_runtime_toInteger(byteOffset) : 0
            count := IsSet(length) && length != ts_runtime_undefined()
                ? ts_runtime_toInteger(length) : source.Storage.Size - offset
            if offset < 0 || count < 0 || count > source.Storage.Size - offset
                throw ts_runtime_RangeError("Invalid Uint8Array view bounds")
            this.Buffer := source
            this.Offset := Integer(offset)
            this.Count := Integer(count)
            return
        }
        values := IsSet(source) && IsObject(source) && !ts_runtime_isNullish(source)
            ? ts_runtime_arrayFrom(source) : []
        this.Buffer := ts_runtime_ArrayBuffer(values.Length ? Float(values.Length) :
            (IsSet(source) && !IsObject(source) ? source : 0.0))
        this.Offset := 0
        this.Count := this.Buffer.Storage.Size
        for index, value in values
            this.Write(Float(index - 1), value)
    }

    Length => Float(this.Count)
    ByteLength => Float(this.Count)
    ByteOffset => Float(this.Offset)

    Read(index) {
        if index >= 0 && index < this.Count && index == Floor(index)
            return Float(NumGet(this.Buffer.Storage, this.Offset + Integer(index), "UChar"))
        return ts_runtime_undefined()
    }

    Write(index, value) {
        converted := ts_runtime_toInteger(value)
        if index >= 0 && index < this.Count && index == Floor(index) {
            byte := ts_runtime_numberIsFinite(Float(converted)) ? Integer(Mod(converted, 256)) & 255 : 0
            NumPut("UChar", byte, this.Buffer.Storage, this.Offset + Integer(index))
        }
        return value
    }

    At(index := unset) {
        position := IsSet(index) ? ts_runtime_toInteger(index) : 0
        return this.Read(position < 0 ? position + this.Count : position)
    }

    Subarray(start := unset, finish := unset) {
        first := IsSet(start) ? ts_runtime_relativeIndex(ts_runtime_toInteger(start), this.Count) : 0
        last := IsSet(finish) && finish != ts_runtime_undefined()
            ? ts_runtime_relativeIndex(ts_runtime_toInteger(finish), this.Count) : this.Count
        return ts_runtime_Uint8Array(this.Buffer, Float(this.Offset + first), Float(Max(0, last - first)))
    }

    Slice(start := unset, finish := unset) => ts_runtime_Uint8Array(this.Subarray(start?, finish?))

    Set(source, start := unset) {
        offset := IsSet(start) ? ts_runtime_toInteger(start) : 0
        length := source is ts_runtime_Uint8Array ? source.Count : source is Array ? source.Length
            : ts_runtime_toInteger(ts_runtime_optionalField(source, "length"))
        length := Max(0, length)
        if offset < 0 || offset > this.Count || length > this.Count - offset
            throw ts_runtime_RangeError("Invalid Uint8Array.set bounds")
        if source is ts_runtime_Uint8Array {
            if length
                DllCall("ntdll\\RtlMoveMemory", "Ptr", this.Buffer.Storage.Ptr + Integer(this.Offset + offset),
                    "Ptr", source.Buffer.Storage.Ptr + source.Offset, "UPtr", Integer(length))
        } else {
            Loop length {
                value := source is Array ? ts_runtime_arrayAt(source, A_Index - 1)
                    : ts_runtime_optionalField(source, String(A_Index - 1))
                this.Write(Float(offset + A_Index - 1), value)
            }
        }
        return ts_runtime_undefined()
    }

    Values() => ts_runtime_ByteArrayIterator(this, "values")
    Keys() => ts_runtime_ByteArrayIterator(this, "keys")
    Entries() => ts_runtime_ByteArrayIterator(this, "entries")
    ts_runtime_symbol_iterator() => this.Values()
}

class ts_runtime_ByteArrayIterator {
    __New(view, mode) {
        this.View := view
        this.Mode := mode
        this.Index := 0
    }

    Next(*) {
        if this.Index >= this.View.Count
            return this.Close()
        index := this.Index++
        value := this.Mode == "keys" ? Float(index) : this.View.Read(index)
        if this.Mode == "entries"
            value := [Float(index), value]
        return Map("done", false, "value", value)
    }

    Close(*) {
        this.Index := this.View.Count
        return Map("done", true, "value", ts_runtime_undefined())
    }
}`
