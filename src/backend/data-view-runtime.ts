export const dataViewRuntime = `ts_runtime_reverseViewWord(source, index, target, destination, width) {
    if width == 2 {
        word := NumGet(source, index, "UShort")
        NumPut("UShort", (word << 8) | (word >> 8), target, destination)
        return
    }
    wordType := width == 4 ? "UInt" : "Int64"
    word := NumGet(source, index, wordType)
    word := ((word & 0x00FF00FF00FF00FF) << 8) | ((word >>> 8) & 0x00FF00FF00FF00FF)
    if width == 8
        word := ((word & 0x0000FFFF0000FFFF) << 16) | ((word >>> 16) & 0x0000FFFF0000FFFF)
    shift := width * 4
    NumPut(wordType, (word << shift) | (word >>> shift), target, destination)
}

ts_runtime_isView(value := unset, extra*) {
    return IsSet(value) && (value is ts_runtime_DataView || value is ts_runtime_TypedArray)
}

class ts_runtime_DataView {
    ts_runtime_intrinsicPrototype() => ts_runtime_binaryIntrinsic("DataView")["prototype"]
    __New(source := unset, byteOffset := unset, byteLength := unset, extra*) {
        if !IsSet(source) || !(source is ts_runtime_ByteBuffer)
            throw TypeError("DataView requires an ArrayBuffer or SharedArrayBuffer")
        offset := IsSet(byteOffset) ? ts_runtime_toInteger(byteOffset) : 0
        source.RequireAttached()
        size := source.Storage.Size
        if offset < 0 || offset > size
            throw ts_runtime_RangeError("Invalid DataView offset")
        explicitLength := IsSet(byteLength) && byteLength != ts_runtime_undefined()
        length := explicitLength
            ? ts_runtime_toInteger(byteLength) : size - offset
        source.RequireAttached()
        if length < 0 || offset > source.Storage.Size || length > source.Storage.Size - offset
            throw ts_runtime_RangeError("Invalid DataView length")
        this.Buffer := source
        this.Offset := Integer(offset)
        this.FixedCount := !explicitLength && source.DynamicLength ? -1 : Integer(length)
    }

    Count {
        get {
            this.Buffer.RequireAttached()
            available := this.Buffer.Storage.Size - this.Offset
            if available < 0 || this.FixedCount > available
                throw TypeError("DataView is out of bounds")
            return this.FixedCount < 0 ? available : this.FixedCount
        }
    }

    ByteOffset {
        get {
            return Float(this.CheckBounds(0, 0))
        }
    }
    ByteLength => Float(this.Count)

    CheckBounds(offset, width) {
        if offset < 0 || offset > this.Count - width
            throw ts_runtime_RangeError("DataView access is outside the view")
        return this.Offset + Integer(offset)
    }

    Read(type, width, position := unset, littleEndian := false, extra*) {
        offset := IsSet(position) ? ts_runtime_toInteger(position) : 0
        index := this.CheckBounds(offset, width)
        source := this.Buffer.Storage
        if width > 1 && !ts_runtime_truthy(littleEndian) {
            bytes := Buffer(width)
            ts_runtime_reverseViewWord(source, index, bytes, 0, width)
            source := bytes
            index := 0
        }
        if type == "Int64" || type == "UInt64"
            return ts_runtime_readBig64(source, index, type == "Int64")
        return Float(NumGet(source, index, type))
    }

    Write(type, width, position := unset, value := unset, littleEndian := false, extra*) {
        offset := IsSet(position) ? ts_runtime_toInteger(position) : 0
        big := type == "Int64" || type == "UInt64"
        input := value ?? ts_runtime_undefined()
        if big
            number := ts_runtime_coerceBigInt(input)
        else {
            number := ts_runtime_toNumeric(input)
            if !(number is Float)
                throw TypeError("Cannot convert BigInt to Number")
            if type != "Float" && type != "Double"
                number := ts_runtime_numberIsFinite(number) ? Integer(Mod(ts_runtime_toInteger(number), 2 ** (width * 8))) : 0
        }
        index := this.CheckBounds(offset, width)
        data := this.Buffer.Storage
        reverse := width > 1 && !ts_runtime_truthy(littleEndian)
        output := reverse ? Buffer(width) : data
        destination := reverse ? 0 : index
        if big
            ts_runtime_writeBig64(output, destination, number)
        else
            NumPut(type, number, output, destination)
        if reverse
            ts_runtime_reverseViewWord(output, 0, data, index, width)
        return ts_runtime_undefined()
    }
}`
