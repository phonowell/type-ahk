export const bigintRuntime = `class ts_runtime_BigInt {
    __New(digits) {
        this.Digits := digits
    }
}

ts_runtime_bigints(operator, left, right) {
    left := left.Digits
    right := right.Digits
    leftNegative := SubStr(left, 1, 1) == "-"
    rightNegative := SubStr(right, 1, 1) == "-"
    a := leftNegative ? SubStr(left, 2) : left
    b := rightNegative ? SubStr(right, 2) : right
    magnitude := ts_runtime_bigCompare(a, b)
    order := leftNegative != rightNegative ? (leftNegative ? -1 : 1) : (leftNegative ? -magnitude : magnitude)
    switch operator {
    case "===": return order == 0
    case "!==": return order != 0
    case "<": return order < 0
    case "<=": return order <= 0
    case ">": return order > 0
    case ">=": return order >= 0
    case "+", "-":
        if operator == "-"
            rightNegative := !rightNegative
        if leftNegative == rightNegative
            return ts_runtime_bigSigned(ts_runtime_bigAdd(a, b), leftNegative)
        if magnitude >= 0
            return ts_runtime_bigSigned(ts_runtime_bigSubtract(a, b), leftNegative)
        return ts_runtime_bigSigned(ts_runtime_bigSubtract(b, a), rightNegative)
    case "*":
        return ts_runtime_bigSigned(ts_runtime_bigMultiply(a, b), leftNegative != rightNegative)
    case "/", "%":
        result := ts_runtime_bigDivide(a, b)
        if operator == "%"
            return ts_runtime_bigSigned(result.remainder, leftNegative)
        return ts_runtime_bigSigned(result.quotient, leftNegative != rightNegative)
    case "**":
        if rightNegative
            throw ValueError("BigInt exponent must be nonnegative")
        odd := Mod(Integer(SubStr(b, -1)), 2)
        return ts_runtime_bigSigned(ts_runtime_bigPower(a, b), leftNegative && odd)
    }
}

ts_runtime_bigSigned(digits, negative) {
    return ts_runtime_BigInt(negative && digits != "0" ? "-" . digits : digits)
}

ts_runtime_bigCompare(a, b) {
    length := StrLen(a) - StrLen(b)
    return length ? length : StrCompare(a, b, true)
}

ts_runtime_bigAdd(a, b) {
    result := ""
    carry := 0
    width := Max(StrLen(a), StrLen(b))
    Loop width {
        take := A_Index
        left := take <= StrLen(a) ? Integer(SubStr(a, -take, 1)) : 0
        right := take <= StrLen(b) ? Integer(SubStr(b, -take, 1)) : 0
        sum := left + right + carry
        result := Mod(sum, 10) . result
        carry := sum // 10
    }
    return carry ? carry . result : result
}

ts_runtime_bigSubtract(a, b) {
    result := ""
    borrow := 0
    Loop StrLen(a) {
        take := A_Index
        left := Integer(SubStr(a, -take, 1))
        right := take <= StrLen(b) ? Integer(SubStr(b, -take, 1)) : 0
        difference := left - right - borrow
        borrow := difference < 0
        result := (borrow ? difference + 10 : difference) . result
    }
    result := LTrim(result, "0")
    return StrLen(result) ? result : "0"
}

ts_runtime_bigMultiply(a, b) {
    result := "0"
    trailing := ""
    Loop StrLen(b) {
        digit := Integer(SubStr(b, -A_Index, 1))
        carry := 0
        partial := trailing
        Loop StrLen(a) {
            value := Integer(SubStr(a, -A_Index, 1)) * digit + carry
            partial := Mod(value, 10) . partial
            carry := value // 10
        }
        if carry
            partial := carry . partial
        if digit
            result := ts_runtime_bigAdd(result, partial)
        trailing .= "0"
    }
    return result
}

ts_runtime_bigDivide(a, b) {
    if b == "0"
        throw ZeroDivisionError("BigInt division by zero")
    quotient := ""
    remainder := "0"
    Loop Parse a {
        remainder := remainder == "0" ? A_LoopField : remainder . A_LoopField
        digit := 0
        while ts_runtime_bigCompare(remainder, b) >= 0 {
            remainder := ts_runtime_bigSubtract(remainder, b)
            digit += 1
        }
        quotient .= digit
    }
    quotient := LTrim(quotient, "0")
    return {quotient: StrLen(quotient) ? quotient : "0", remainder: remainder}
}

ts_runtime_bigPower(base, exponent) {
    result := "1"
    while exponent != "0" {
        half := ts_runtime_bigDivide(exponent, "2")
        if half.remainder != "0"
            result := ts_runtime_bigMultiply(result, base)
        exponent := half.quotient
        if exponent != "0"
            base := ts_runtime_bigMultiply(base, base)
    }
    return result
}`
