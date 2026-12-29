import { coercionRuntime } from './coercion-runtime.js'

export const hostOperators = (htmlDda: boolean) => ({
  looseEqual: coercionRuntime(htmlDda),
  isNullish: `ts_runtime_equalsNull(value) {
    return ${htmlDda ? 'Type(value) == "ts_runtime_HTMLDDA" || ' : ''}ts_runtime_isNullish(value)
}

ts_runtime_isNullish(value) {
    return IsObject(value) && (value == ts_runtime_null() || value == ts_runtime_undefined())
}`,
  truthy: `ts_runtime_truthy(value) {
    switch Type(value) {
${htmlDda ? '    case "ts_runtime_HTMLDDA": return false\n' : ''}    case "Integer": return value != 0
    case "Float": return value != 0 && value == value
    case "String": return StrLen(value) != 0
    case "ts_runtime_BigInt": return value.Digits != "0"
    default: return !ts_runtime_isNullish(value)
    }
}`,
  typeOf: `ts_runtime_typeOfOperator(value) {
    return ${htmlDda ? 'Type(value) == "ts_runtime_HTMLDDA" ? "undefined" : ' : ''}ts_runtime_typeOf(value)
}

ts_runtime_typeOf(value) {
    switch Type(value) {
    case "Integer":
        return "boolean"
    case "Float":
        return "number"
    case "String":
        return "string"
    case "ts_runtime_BigInt":
        return "bigint"
    case "ts_runtime_SymbolValue":
        return "symbol"
    case "Func", "Closure", "BoundFunc", "Class", "ts_runtime_RecordMethod", "ts_runtime_ReceiverCallable":
        return "function"
    case "ts_runtime_Proxy":
        return value.Callable ? "function" : "object"
    default:
        if IsObject(value) && HasMethod(value, "Call")
            return "function"
        return value == ts_runtime_undefined() ? "undefined" : "object"
    }
}`,
})

export const primitiveRuntime = {
  ...hostOperators(false),
  toString: `ts_runtime_toString(value) {
    switch Type(value) {
    case "String":
        return value
    case "Integer":
        return value ? "true" : "false"
    case "Float":
        return ts_runtime_numberString(value)
    case "ts_runtime_BigInt":
        return value.Digits
    default:
        if value == ts_runtime_undefined()
            return "undefined"
        if value == ts_runtime_null()
            return "null"
        throw TypeError("Expected a primitive string substitution")
    }
}`,
  propertyKey: `ts_runtime_propertyKey(value) {
    category := Type(value)
    if category == "String" || category == "ts_runtime_SymbolValue"
        return value
    value := ts_runtime_toPrimitive(value, "string")
    return Type(value) == "ts_runtime_SymbolValue" ? value : ts_runtime_toString(value)
}`,
  numberString: `ts_runtime_numberString(value) {
    if value == 0
        return "0"
    if value >= -9007199254740991 && value <= 9007199254740991
        && (whole := Integer(value)) == value
        return String(whole)
    if ts_runtime_numberIsNaN(value)
        return "NaN"
    if !ts_runtime_numberIsFinite(value)
        return value < 0 ? "-Infinity" : "Infinity"
    Loop 17 {
        rendered := Format("{:." . A_Index . "g}", value)
        if Float(rendered) == value
            break
    }
    if !RegExMatch(rendered, "i)^(-?)([0-9])(?:[.]([0-9]+))?e([+-]?[0-9]+)$", &parts)
        return rendered
    exponent := Integer(parts[4])
    if exponent < -6 || exponent >= 21
        return SubStr(rendered, 1, InStr(rendered, "e") - 1) . "e" . (exponent >= 0 ? "+" : "") . exponent
    sign := parts[1]
    digits := parts[2] . parts[3]
    point := exponent + 1
    if point <= 0
        return sign . "0." . ts_runtime_zeroes(-point) . digits
    if point >= StrLen(digits)
        return sign . digits . ts_runtime_zeroes(point - StrLen(digits))
    return sign . SubStr(digits, 1, point) . "." . SubStr(digits, point + 1)
}

ts_runtime_zeroes(count) {
    text := ""
    Loop count
        text .= "0"
    return text
}`,
  bitwise: `ts_runtime_bitwise(operator, left, right := 0) {
    left := ts_runtime_int32(left)
    right := ts_runtime_int32(right)
    shift := right & 31
    switch operator {
    case "&": return Float(left & right)
    case "|": return Float(left | right)
    case "^": return Float(left ^ right)
    case "~": return Float(~left)
    case "<<": return Float(ts_runtime_int32(left << shift))
    case ">>": return Float(left >> shift)
    case ">>>": return Float((left & 0xffffffff) >> shift)
    }
}

ts_runtime_int32(value) {
    if value >= -2147483648 && value <= 2147483647
        return Integer(value)
    if Type(value) == "Float" && !ts_runtime_numberIsFinite(value)
        return 0
    whole := value < 0 ? Ceil(value) : Floor(value)
    if whole < -2147483648 || whole > 2147483647 {
        whole := Mod(whole, 4294967296)
        if whole > 2147483647
            whole -= 4294967296
        else if whole < -2147483648
            whole += 4294967296
    }
    return Integer(whole)
}`,
}
