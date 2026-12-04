import { typedArrays } from '../typed-arrays.js'

const classes = Object.entries(typedArrays).map(([name, element]) => `class ts_runtime_${name} extends ts_runtime_TypedArray {
    Format => "${element.format}"
    Width => ${element.bytes}
    Kind => "${element.kind}"
    Create(args*) => ts_runtime_${name}(args*)
}`).join('\n\n')

export const byteArrayRuntime = `class ts_runtime_TypedArray {
    __New(source := unset, byteOffset := unset, length := unset, extra*) {
        width := this.Width
        if IsSet(source) && source is ts_runtime_ByteBuffer {
            offset := IsSet(byteOffset) ? ts_runtime_toInteger(byteOffset) : 0
            size := source.Storage.Size
            if offset < 0 || offset > size || Mod(offset, width)
                throw ts_runtime_RangeError("Invalid typed array offset")
            if IsSet(length) && length != ts_runtime_undefined()
                count := ts_runtime_toInteger(length)
            else {
                if Mod(size - offset, width)
                    throw ts_runtime_RangeError("Invalid typed array byte length")
                count := (size - offset) // width
            }
            if count < 0 || count > (size - offset) // width
                throw ts_runtime_RangeError("Invalid typed array view bounds")
            this.Buffer := source
            this.Offset := Integer(offset)
            this.Count := Integer(count)
            return
        }
        if IsSet(source) && source is ts_runtime_TypedArray && this.IsBigInteger() != source.IsBigInteger()
            throw TypeError("Cannot mix Number and BigInt typed arrays")
        fromObject := IsSet(source) && ts_runtime_isObjectValue(source)
        values := fromObject ? ts_runtime_arrayFrom(source) : []
        count := fromObject ? values.Length : ts_runtime_toInteger(source ?? ts_runtime_undefined())
        if count < 0 || count > 9007199254740991 // width
            throw ts_runtime_RangeError("Invalid typed array length")
        this.Buffer := ts_runtime_ArrayBuffer(Float(count * width))
        this.Offset := 0
        this.Count := Integer(count)
        for index, value in values
            this.Write(index - 1, value)
    }

    Length => Float(this.Count)
    ByteLength => Float(this.Count * this.Width)
    ByteOffset => Float(this.Offset)
    BytesPerElement => Float(this.Width)

    IsBigInteger() => this.Kind == "big-signed" || this.Kind == "big-unsigned"

    Read(index) {
        if index >= 0 && index < this.Count && index == Floor(index) {
            address := this.Offset + Integer(index) * this.Width
            data := this.Buffer.Storage
            if this.IsBigInteger()
                return ts_runtime_readBig64(data, address, this.Kind == "big-signed")
            return Float(NumGet(data, address, this.Format))
        }
        return ts_runtime_undefined()
    }

    Write(index, value) {
        converted := this.Convert(value)
        if index >= 0 && index < this.Count && index == Floor(index)
            this.Store(index, converted)
        return value
    }

    Convert(value) {
        if this.IsBigInteger()
            return ts_runtime_typedBigInt(value)
        else {
            converted := ts_runtime_toNumeric(value)
            if !(converted is Float)
                throw TypeError("Cannot convert BigInt to Number")
            if this.Kind == "clamped" {
                if ts_runtime_numberIsNaN(converted) || converted <= 0
                    converted := 0
                else if converted >= 255
                    converted := 255
                else {
                    lower := Floor(converted)
                    fraction := converted - lower
                    converted := lower + (fraction > 0.5 || (fraction == 0.5 && Mod(lower, 2)))
                }
            } else if this.Kind == "integer"
                converted := ts_runtime_numberIsFinite(converted) ? Integer(Mod(ts_runtime_toInteger(converted), 2 ** (this.Width * 8))) : 0
        }
        return converted
    }

    Store(index, converted) {
        address := this.Offset + Integer(index) * this.Width
        if this.IsBigInteger()
            ts_runtime_writeBig64(this.Buffer.Storage, address, converted)
        else
            NumPut(this.Format, converted, this.Buffer.Storage, address)
    }

    Move(target, source, count) {
        storage := this.Buffer.Storage.Ptr + this.Offset
        DllCall("ntdll\\RtlMoveMemory", "Ptr", storage + Integer(target) * this.Width,
            "Ptr", storage + Integer(source) * this.Width, "UPtr", Integer(count) * this.Width)
    }

    At(index := unset, extra*) {
        position := ts_runtime_toInteger(index ?? ts_runtime_undefined())
        return this.Read(position < 0 ? position + this.Count : position)
    }

    Subarray(start := unset, finish := unset, extra*) {
        first := ts_runtime_relativeIndex(ts_runtime_toInteger(start ?? ts_runtime_undefined()), this.Count)
        last := IsSet(finish) && finish != ts_runtime_undefined()
            ? ts_runtime_relativeIndex(ts_runtime_toInteger(finish), this.Count) : this.Count
        return this.Create(this.Buffer, Float(this.Offset + first * this.Width), Float(Max(0, last - first)))
    }

    Slice(start := unset, finish := unset, extra*) => this.Create(this.Subarray(start?, finish?))

    Set(source, start := unset, extra*) {
        offset := ts_runtime_toInteger(start ?? ts_runtime_undefined())
        if offset < 0 || offset > this.Count
            throw ts_runtime_RangeError("Invalid typed array set bounds")
        typed := source is ts_runtime_TypedArray
        if typed && this.IsBigInteger() != source.IsBigInteger()
            throw TypeError("Cannot mix Number and BigInt typed arrays")
        if ts_runtime_isNullish(source)
            throw TypeError("Expected a typed array or an array-like value")
        length := typed ? source.Count : source is Array ? source.Length : Type(source) == "String" ? StrLen(source)
            : source is Map ? ts_runtime_toInteger(ts_runtime_optionalField(source, "length")) : 0
        length := Max(0, length)
        if length > this.Count - offset
            throw ts_runtime_RangeError("Invalid typed array set bounds")
        if typed && Type(source) == Type(this) {
            if length
                DllCall("ntdll\\RtlMoveMemory", "Ptr", this.Buffer.Storage.Ptr + this.Offset + Integer(offset) * this.Width,
                    "Ptr", source.Buffer.Storage.Ptr + source.Offset, "UPtr", Integer(length) * this.Width)
        } else {
            if typed && source.Buffer == this.Buffer
                source := source.Slice()
            Loop length {
                index := A_Index - 1
                if typed
                    value := source.Read(index)
                else if source is Array
                    value := ts_runtime_arrayAt(source, index)
                else if Type(source) == "String"
                    value := SubStr(source, A_Index, 1)
                else
                    value := ts_runtime_optionalField(source, String(index))
                this.Write(offset + index, value)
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
}

ts_runtime_typedBigInt(value) {
    value := ts_runtime_toPrimitive(value, "number")
    if value is ts_runtime_BigInt
        return value
    if Type(value) == "Integer"
        return ts_runtime_BigInt(value ? "1" : "0")
    if Type(value) == "String" {
        digits := ts_runtime_integerText(ts_runtime_trimNumber(value))
        if digits == ""
            throw ts_runtime_SyntaxError("Invalid BigInt text")
        return ts_runtime_BigInt(digits)
    }
    throw TypeError("Cannot convert value to BigInt")
}

ts_runtime_readBig64(buffer, offset, signed) {
    high := NumGet(buffer, offset + 4, "UInt")
    low := NumGet(buffer, offset, "UInt")
    digits := ts_runtime_bigAdd(ts_runtime_bigMultiply(String(high), "4294967296"), String(low))
    if signed && high >= 2147483648
        digits := "-" . ts_runtime_bigSubtract("18446744073709551616", digits)
    return ts_runtime_BigInt(digits)
}

ts_runtime_writeBig64(buffer, offset, value) {
    digits := value.Digits
    negative := SubStr(digits, 1, 1) == "-"
    reduced := ts_runtime_bigDivide(negative ? SubStr(digits, 2) : digits, "18446744073709551616").remainder
    if negative && reduced != "0"
        reduced := ts_runtime_bigSubtract("18446744073709551616", reduced)
    words := ts_runtime_bigDivide(reduced, "4294967296")
    NumPut("UInt", Integer(words.remainder), "UInt", Integer(words.quotient), buffer, offset)
}

${classes}`
