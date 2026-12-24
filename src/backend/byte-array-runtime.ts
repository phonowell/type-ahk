import { typedArrays } from '../typed-arrays.js'

const classes = Object.entries(typedArrays).map(([name, element]) => `class ts_runtime_${name} extends ts_runtime_TypedArray {
    ts_runtime_jsTypedArrayName => "${name}"
    Format => "${element.format}"
    Width => ${element.bytes}
    Kind => "${element.kind}"
    Create(args*) => ts_runtime_${name}(args*)
}`).join('\n\n')

export const byteArrayRuntime = `ts_runtime_copyElements(source, target) {
    count := source.Count
    if !count
        return 0.0
    ; Overlap requires forward element semantics. Float copies must preserve
    ; the existing read/write handling of NaN values.
    if source is ts_runtime_TypedArray && target is ts_runtime_TypedArray && source.Buffer != target.Buffer
        && source.Kind == "integer" && source.Format == target.Format {
        bytes := Min(count, target.Count) * source.Width
        if bytes
            DllCall("ntdll\\RtlMoveMemory", "Ptr", target.Buffer.Storage.Ptr + target.Offset,
                "Ptr", source.Buffer.Storage.Ptr + source.Offset, "UPtr", bytes)
    } else {
        Loop count
            target.Write(A_Index - 1, source.Read(A_Index - 1))
    }
    return Float(count)
}

class ts_runtime_TypedView {
    Count {
        get {
            if this.OutOfBounds()
                return 0
            return this.FixedCount < 0 ? (this.Buffer.Storage.Size - this.Offset) // this.Width : this.FixedCount
        }
    }

    Length => Float(this.Count)
    ByteLength => Float(this.Count * this.Width)
    ByteOffset => this.OutOfBounds() ? 0.0 : Float(this.Offset)
    BytesPerElement => Float(this.Width)

    IsBigInteger() => this.Kind == "big-signed" || this.Kind == "big-unsigned"

    OutOfBounds() {
        if this.Buffer.Detached
            return true
        size := this.Buffer.Storage.Size
        return this.Offset > size || (this.FixedCount >= 0 && this.Offset + this.FixedCount * this.Width > size)
    }

    RequireValid() {
        if this.OutOfBounds()
            throw TypeError("Typed array view is out of bounds")
    }
}

class ts_runtime_TypedArray extends ts_runtime_TypedView {
    ts_runtime_intrinsicPrototype() => ts_runtime_typedArrayIntrinsic(this.ts_runtime_jsTypedArrayName)["prototype"]

    __New(source := unset, byteOffset := unset, length := unset, extra*) {
        width := this.Width
        if IsSet(source) && source is ts_runtime_ByteBuffer {
            offset := IsSet(byteOffset) ? ts_runtime_toInteger(byteOffset) : 0
            source.RequireAttached()
            size := source.Storage.Size
            if offset < 0 || offset > size || Mod(offset, width)
                throw ts_runtime_RangeError("Invalid typed array offset")
            explicitLength := IsSet(length) && length != ts_runtime_undefined()
            if explicitLength
                count := ts_runtime_toInteger(length)
            else {
                if !source.DynamicLength && Mod(size - offset, width)
                    throw ts_runtime_RangeError("Invalid typed array byte length")
                count := (size - offset) // width
            }
            source.RequireAttached()
            if count < 0 || offset > source.Storage.Size || count > (source.Storage.Size - offset) // width
                throw ts_runtime_RangeError("Invalid typed array view bounds")
            this.Buffer := source
            this.Offset := Integer(offset)
            this.FixedCount := !explicitLength && source.DynamicLength ? -1 : Integer(count)
            return
        }
        if IsSet(source) && source is ts_runtime_TypedArray
            source.RequireValid()
        if IsSet(source) && source is ts_runtime_TypedArray && this.IsBigInteger() != source.IsBigInteger()
            throw TypeError("Cannot mix Number and BigInt typed arrays")
        fromObject := IsSet(source) && ts_runtime_isObjectValue(source)
        values := fromObject ? ts_runtime_arrayFrom(source) : []
        count := fromObject ? values.Length : ts_runtime_toInteger(source ?? ts_runtime_undefined())
        if count < 0 || count > 9007199254740991 // width
            throw ts_runtime_RangeError("Invalid typed array length")
        this.Buffer := ts_runtime_ArrayBuffer(Float(count * width))
        this.Offset := 0
        this.FixedCount := Integer(count)
        if values.Length && !this.IsBigInteger() {
            storage := this.Buffer.Storage
            format := this.Format
            kind := this.Kind
            for index, value in values {
                ; NumPut truncates integer stores to the selected element width.
                if value is Float && kind == "float"
                    NumPut(format, value, storage, (index - 1) * width)
                else if value is Float && ((kind == "integer" && Abs(value) <= 9007199254740991) ||
                    (value >= 0 && value <= 255)) && Floor(value) == value
                    NumPut(format, Integer(value), storage, (index - 1) * width)
                else
                    this.Write(index - 1, value)
            }
        } else {
            for index, value in values
                this.Write(index - 1, value)
        }
    }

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
            return ts_runtime_coerceBigInt(value)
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

    ts_runtime_symbol_iterator() => ts_runtime_TypedArray_Values(this)
}

ts_runtime_TypedArray_Move(self, target, source, count) {
    storage := self.Buffer.Storage.Ptr + self.Offset
    DllCall("ntdll\\RtlMoveMemory", "Ptr", storage + Integer(target) * self.Width,
        "Ptr", storage + Integer(source) * self.Width, "UPtr", Integer(count) * self.Width)
}

ts_runtime_TypedArray_At(self, index := unset, extra*) {
    self.RequireValid()
    length := self.Count
    position := ts_runtime_toInteger(index ?? ts_runtime_undefined())
    if position < 0
        position += length
    return position < length ? self.Read(position) : ts_runtime_undefined()
}

ts_runtime_TypedArray_Subarray(self, start := unset, finish := unset, extra*) {
    length := self.Count
    first := ts_runtime_relativeIndex(ts_runtime_toInteger(start ?? ts_runtime_undefined()), length)
    explicitEnd := IsSet(finish) && finish != ts_runtime_undefined()
    last := explicitEnd
        ? ts_runtime_relativeIndex(ts_runtime_toInteger(finish), length) : length
    offset := Float(self.Offset + first * self.Width)
    return self.FixedCount < 0 && !explicitEnd ? ts_runtime_typedSpeciesCreate(self, self.Buffer, offset)
        : ts_runtime_typedSpeciesCreate(self, self.Buffer, offset, Float(Max(0, last - first)))
}

ts_runtime_TypedArray_Slice(self, start := unset, finish := unset, extra*) {
    self.RequireValid()
    length := self.Count
    first := ts_runtime_relativeIndex(ts_runtime_toInteger(start ?? ts_runtime_undefined()), length)
    last := IsSet(finish) && finish != ts_runtime_undefined()
        ? ts_runtime_relativeIndex(ts_runtime_toInteger(finish), length) : length
    count := Max(0, last - first)
    result := ts_runtime_typedSpeciesCreate(self, Float(count))
    if count {
        self.RequireValid()
        count := Max(0, Min(count, self.Count - first))
        if result.ts_runtime_jsTypedArrayName == self.ts_runtime_jsTypedArrayName {
            target := result.Buffer.Storage.Ptr + result.Offset
            source := self.Buffer.Storage.Ptr + self.Offset + Integer(first) * self.Width
            bytes := Integer(count) * self.Width
            if target > source && target < source + bytes {
                ; Slice copies forwards, including when species aliases the source.
                Loop bytes
                    NumPut("UChar", NumGet(source, A_Index - 1, "UChar"), target, A_Index - 1)
            } else
                DllCall("ntdll\\RtlMoveMemory", "Ptr", target, "Ptr", source, "UPtr", bytes)
        } else {
            Loop count
                result.Write(A_Index - 1, self.Read(first + A_Index - 1))
        }
    }
    return result
}

ts_runtime_TypedArray_Set(self, source := unset, start := unset, extra*) {
    source := source ?? ts_runtime_undefined()
    offset := ts_runtime_toInteger(start ?? ts_runtime_undefined())
    if offset < 0
        throw ts_runtime_RangeError("Invalid typed array set bounds")
    typed := source is ts_runtime_TypedArray
    self.RequireValid()
    capacity := self.Count
    if typed {
        source.RequireValid()
        length := source.Count
    } else {
        source := ts_runtime_arrayLike(source)
        length := ts_runtime_arrayLikeLength(source)
    }
    if offset > capacity || length > capacity - offset
        throw ts_runtime_RangeError("Invalid typed array set bounds")
    if typed && self.IsBigInteger() != source.IsBigInteger()
        throw TypeError("Cannot mix Number and BigInt typed arrays")
    if typed && source.ts_runtime_jsTypedArrayName == self.ts_runtime_jsTypedArrayName {
        if length
            DllCall("ntdll\\RtlMoveMemory", "Ptr", self.Buffer.Storage.Ptr + self.Offset + Integer(offset) * self.Width,
                "Ptr", source.Buffer.Storage.Ptr + source.Offset, "UPtr", Integer(length) * self.Width)
    } else {
        if typed && source.Buffer == self.Buffer
            source := source.Create(source)
        Loop length {
            index := A_Index - 1
            value := typed ? source.Read(index) : ts_runtime_arrayLikeGet(source, index)
            self.Write(offset + index, value)
        }
    }
    return ts_runtime_undefined()
}

ts_runtime_TypedArray_Values(self, *) => ts_runtime_ByteArrayIterator(self, "values")
ts_runtime_TypedArray_Keys(self, *) => ts_runtime_ByteArrayIterator(self, "keys")
ts_runtime_TypedArray_Entries(self, *) => ts_runtime_ByteArrayIterator(self, "entries")

class ts_runtime_ByteArrayIterator {
    ts_runtime_intrinsicPrototype() => ts_runtime_iteratorPrototype("Array Iterator")

    __New(view, mode) {
        view.RequireValid()
        this.View := view
        this.Mode := mode
        this.Index := 0
    }

    Next(*) {
        if this.Index < 0
            return this.Close()
        this.View.RequireValid()
        if this.Index >= this.View.Count
            return this.Close()
        index := this.Index++
        value := this.Mode == "keys" ? Float(index) : this.View.Read(index)
        if this.Mode == "entries"
            value := [Float(index), value]
        return ts_runtime_createIteratorResult(value, false)
    }

    ts_runtime_iteratorNext(*) => this.Next()
    ts_runtime_symbol_iterator(*) => this

    Close(*) {
        this.Index := -1
        return ts_runtime_createIteratorResult(ts_runtime_undefined(), true)
    }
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
    reduced := ts_runtime_bigModulo(value.Digits, "18446744073709551616")
    words := ts_runtime_bigDivide(reduced, "4294967296")
    NumPut("UInt", Integer(words.remainder), "UInt", Integer(words.quotient), buffer, offset)
}

${classes}`
