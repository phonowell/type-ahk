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
    shift := Integer(width) * 4
    NumPut(wordType, (word << shift) | (word >>> shift), target, destination)
}

class ts_runtime_DataView {
    __New(source := unset, byteOffset := unset, byteLength := unset, extra*) {
        if !IsSet(source) || !(source is ts_runtime_ByteBuffer)
            throw TypeError("DataView requires an ArrayBuffer or SharedArrayBuffer")
        offset := IsSet(byteOffset) ? ts_runtime_toInteger(byteOffset) : 0
        size := source.Storage.Size
        if offset < 0 || offset > size
            throw ts_runtime_RangeError("Invalid DataView offset")
        length := IsSet(byteLength) && byteLength != ts_runtime_undefined()
            ? ts_runtime_toInteger(byteLength) : size - offset
        if length < 0 || length > size - offset
            throw ts_runtime_RangeError("Invalid DataView length")
        this.Buffer := source
        this.Offset := Integer(offset)
        this.Count := Integer(length)
    }

    ByteOffset => Float(this.Offset)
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
        if width == 1 || ts_runtime_truthy(littleEndian)
            return Float(NumGet(source, index, type))
        bytes := Buffer(width)
        ts_runtime_reverseViewWord(source, index, bytes, 0, width)
        return Float(NumGet(bytes, 0, type))
    }

    Write(type, width, position := unset, value := unset, littleEndian := false, extra*) {
        offset := IsSet(position) ? ts_runtime_toInteger(position) : 0
        number := IsSet(value) ? ts_runtime_toNumeric(value) : ts_runtime_numberConstant("nan")
        if !(number is Float)
            throw TypeError("Cannot convert BigInt to Number")
        index := this.CheckBounds(offset, width)
        if type != "Float" && type != "Double" {
            number := ts_runtime_numberIsFinite(number) ? Integer(Mod(ts_runtime_toInteger(number), 2 ** (width * 8))) : 0
        }
        target := this.Buffer.Storage
        if width == 1 || ts_runtime_truthy(littleEndian)
            NumPut(type, number, target, index)
        else {
            bytes := Buffer(width)
            NumPut(type, number, bytes)
            ts_runtime_reverseViewWord(bytes, 0, target, index, width)
        }
        return ts_runtime_undefined()
    }
}`
