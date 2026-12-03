export const mathRuntime = `ts_runtime_math(method, value := unset, extra*) {
    if method == "random" {
        high := Random(0, 67108863)
        low := Random(0, 134217727)
        return (high * 134217728 + low) / Float(9007199254740992)
    }
    number := ts_runtime_toNumeric(IsSet(value) ? value : ts_runtime_undefined())
    if Type(number) != "Float"
        throw TypeError("Math requires a Number")
    if method == "abs"
        return Abs(number)
    if ts_runtime_numberIsNaN(number)
        return number
    switch method {
    case "floor", "ceil", "trunc", "round":
        if number == 0 || Abs(number) >= 4503599627370496
            return number
        if method == "floor"
            return Float(Floor(number))
        if method == "round" {
            lower := Floor(number)
            result := number - lower >= 0.5 ? lower + 1 : lower
        } else
            result := method == "ceil" || number < 0 ? Ceil(number) : Floor(number)
        return result == 0 && number < 0 ? ts_runtime_numberConstant("negativeZero") : Float(result)
    case "sqrt":
        return number < 0 ? ts_runtime_numberConstant("nan") : number == 0 || !ts_runtime_numberIsFinite(number) ? number : Sqrt(number)
    case "sin", "cos", "tan":
        if !ts_runtime_numberIsFinite(number)
            return ts_runtime_numberConstant("nan")
        if number == 0
            return method == "cos" ? Float(1) : number
        switch method {
        case "sin": return Sin(number)
        case "cos": return Cos(number)
        case "tan": return Tan(number)
        }
    }
    throw Error("Unsupported Math operation", -1, method)
}`
