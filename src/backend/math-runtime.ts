const randomBody = `    high := Random(0, 67108863)
    low := Random(0, 134217727)
    return (high * 134217728 + low) / Float(9007199254740992)`

export const randomRuntime = `ts_runtime_random() {
${randomBody}
}`

export const mathRuntime = `ts_runtime_math(method, args*) {
    if method == "random" {
${randomBody.replace(/^/gm, '    ')}
    }
    if method == "max" || method == "min" || method == "hypot"
        return ts_runtime_mathVariadic(method, args*)
    number := ts_runtime_mathNumber(args.Length ? args[1] : ts_runtime_undefined())
    if method == "pow" || method == "atan2" || method == "imul" {
        right := ts_runtime_mathNumber(args.Length > 1 ? args[2] : ts_runtime_undefined())
        if method == "pow"
            return ts_runtime_numberPower(number, right)
        if method == "imul" {
            product := (ts_runtime_int32(number) * ts_runtime_int32(right)) & 0xffffffff
            return Float(product >= 0x80000000 ? product - 0x100000000 : product)
        }
        return DllCall("ucrtbase\\atan2", "Double", number, "Double", right, "CDecl Double")
    }
    if method == "clz32" {
        bits := ts_runtime_int32(number) & 0xffffffff
        count := 32
        while bits
            bits >>= 1, count--
        return Float(count)
    }
    if method == "fround" {
        bytes := Buffer(4)
        NumPut("Float", number, bytes)
        return Float(NumGet(bytes, 0, "Float"))
    }
    if ts_runtime_numberIsNaN(number)
        return number
    if method == "abs"
        return number == 0 ? 0.0 : !ts_runtime_numberIsFinite(number) ? ts_runtime_numberConstant("positiveInfinity") : Abs(number)
    if method == "sign"
        return number == 0 ? number : number < 0 ? -1.0 : 1.0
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
    return DllCall("ucrtbase\\" . method, "Double", number, "CDecl Double")
}

ts_runtime_mathNumber(value := unset) {
    number := ts_runtime_toNumeric(value ?? ts_runtime_undefined())
    if !(number is Float)
        throw TypeError("Math requires a Number")
    return number
}

ts_runtime_mathVariadic(method, inputs*) {
    numbers := []
    for index, input in inputs {
        if inputs.Has(index)
            numbers.Push(ts_runtime_mathNumber(input))
    }
    if method == "hypot" {
        magnitude := 0.0
        nan := false
        for number in numbers {
            if ts_runtime_numberIsNaN(number)
                nan := true
            else if !ts_runtime_numberIsFinite(number)
                return ts_runtime_numberConstant("positiveInfinity")
            else
                magnitude := Max(magnitude, Abs(number))
        }
        if nan
            return ts_runtime_numberConstant("nan")
        if magnitude == 0
            return 0.0
        sum := 0.0
        correction := 0.0
        for number in numbers {
            scaled := number / magnitude
            part := scaled * scaled - correction
            next := sum + part
            correction := (next - sum) - part
            sum := next
        }
        return magnitude * Sqrt(sum)
    }
    maximum := method == "max"
    best := ts_runtime_numberConstant(maximum ? "negativeInfinity" : "positiveInfinity")
    for number in numbers {
        if ts_runtime_numberIsNaN(number)
            return number
        if (maximum ? number > best : number < best) ||
            (number == 0 && best == 0 && ts_runtime_numberNegative(number) != maximum)
            best := number
    }
    return best
}`
