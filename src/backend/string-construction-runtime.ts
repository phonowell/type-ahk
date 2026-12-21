export const stringConstructionRuntime = `ts_runtime_stringConstruct(method, values*) {
    if method == "raw" {
        source := values.Length ? values[1] : ts_runtime_undefined()
        raw := source is Array && HasProp(source, "Raw") ? source.Raw : ts_runtime_dynamicRead(source, "raw")
        length := Max(0, Min(9007199254740991, ts_runtime_toInteger(ts_runtime_dynamicRead(raw, "length"))))
        result := ""
        Loop length {
            if A_Index > 1 && values.Has(A_Index)
                result .= ts_runtime_stringCoerce(values[A_Index])
            result .= ts_runtime_stringCoerce(ts_runtime_dynamicRead(raw, String(A_Index - 1)))
        }
        return result
    }
    result := ""
    if values.Length > 256
        VarSetStrCapacity(&result, values.Length * (method == "fromCharCode" ? 1 : 2))
    for value in values {
        number := value is Float ? value : ts_runtime_toNumeric(value)
        if !(number is Float)
            throw TypeError("String character arguments must convert to Numbers")
        if method == "fromCharCode" {
            code := number >= 0 && number <= 65535 ? Integer(number)
                : ts_runtime_numberIsFinite(number) ? Integer(Mod(ts_runtime_toInteger(number), 65536)) & 65535 : 0
        } else {
            if !(number >= 0 && number <= 0x10FFFF) || number != Floor(number)
                throw ts_runtime_RangeError("Invalid Unicode code point")
            code := Integer(number)
        }
        result .= Chr(code)
    }
    return result
}`
