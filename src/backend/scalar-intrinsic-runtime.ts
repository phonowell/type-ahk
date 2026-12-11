import { numberConstants } from '../number-intrinsics.js'

const constants = [...numberConstants].map(([key, value]) =>
  `        ts_runtime_intrinsicProperty(constructor, "${key}", Float("${value}"), false, false)`).join('\n')

export const scalarIntrinsicRuntime = `ts_runtime_scalarIntrinsic(kind) {
    static constructors := Map()
    if !constructors.Has(kind)
        constructors[kind] := ts_runtime_newScalarIntrinsic(kind)
    return constructors[kind]
}

ts_runtime_newScalarIntrinsic(kind) {
    number := kind == "Number"
    convert := number ? ts_runtime_scalarNumber : ts_runtime_scalarBoolean
    constructor := ts_runtime_IntrinsicFunction(kind, 1.0, convert, ts_runtime_boxScalar.Bind(convert))
    prototype := ts_runtime_builtInPrototype(kind)
    ts_runtime_intrinsicProperty(constructor, "prototype", prototype, false, false)
    ts_runtime_intrinsicProperty(prototype, "constructor", constructor, true, true)
    ts_runtime_intrinsicProperty(prototype, "valueOf",
        ts_runtime_IntrinsicFunction("valueOf", 0.0, ts_runtime_scalarValueOf.Bind(kind), false, true), true, true)
    if number {
        for method in ["toString", "toFixed", "toExponential", "toPrecision"]
            ts_runtime_intrinsicProperty(prototype, method,
                ts_runtime_IntrinsicFunction(method, 1.0, ts_runtime_numberFormat.Bind(method), false, true), true, true)
        ts_runtime_installNumericLocaleString(prototype, kind)
${constants}
        for property, special in Map("NaN", "nan", "POSITIVE_INFINITY", "positiveInfinity", "NEGATIVE_INFINITY", "negativeInfinity")
            ts_runtime_intrinsicProperty(constructor, property, ts_runtime_numberConstant(special), false, false)
        for method, operation in Map("isNaN", ts_runtime_numberIsNaN, "isFinite", ts_runtime_numberIsFinite,
            "isInteger", ts_runtime_numberIsInteger.Bind(false), "isSafeInteger", ts_runtime_numberIsInteger.Bind(true)) {
            methodValue := ts_runtime_IntrinsicFunction(method, 1.0, ts_runtime_scalarTestNumber.Bind(operation))
            ts_runtime_intrinsicProperty(constructor, method, methodValue, true, true)
        }
        for method in ["parseInt", "parseFloat"]
            ts_runtime_intrinsicProperty(constructor, method, ts_runtime_globalNumberIntrinsic(method), true, true)
    } else
        ts_runtime_intrinsicProperty(prototype, "toString",
            ts_runtime_IntrinsicFunction("toString", 0.0, ts_runtime_booleanToString, false, true), true, true)
    return constructor
}

ts_runtime_globalNumberIntrinsic(method) {
    static functions := Map()
    if !functions.Has(method)
        functions[method] := ts_runtime_IntrinsicFunction(method, method == "parseInt" ? 2.0 : 1.0,
            ts_runtime_globalNumber.Bind(method))
    return functions[method]
}

ts_runtime_scalarTestNumber(operation, value := unset, extra*) => IsSet(value) && operation.Call(value)
ts_runtime_scalarNumber(value := unset, extra*) => ts_runtime_numberConvert(value?)
ts_runtime_scalarBoolean(value := unset, extra*) => IsSet(value) && ts_runtime_truthy(value)
ts_runtime_boxScalar(convert, args*) => ts_runtime_PrimitiveBox(convert.Call(args*))

ts_runtime_scalarValueOf(kind, receiver, *) {
    if receiver == ts_runtime_builtInPrototype(kind)
        return kind == "Number" ? 0.0 : false
    if receiver is ts_runtime_PrimitiveBox
        receiver := receiver.Value
    else if kind == "Number" && IsObject(receiver) && ObjHasOwnProp(receiver, "ts_runtime_numberData")
        receiver := receiver.ts_runtime_numberData
    if Type(receiver) != (kind == "Number" ? "Float" : "Integer")
        throw TypeError("Incompatible receiver for " . kind)
    return receiver
}

ts_runtime_booleanToString(receiver, *) => ts_runtime_toString(ts_runtime_scalarValueOf("Boolean", receiver))

ts_runtime_installNumericLocaleString(prototype, kind) {
    method := ts_runtime_IntrinsicFunction("toLocaleString", 0.0, ts_runtime_numericLocaleString.Bind(kind), false, true)
    ts_runtime_intrinsicProperty(prototype, "toLocaleString", method, true, true)
}

ts_runtime_numericLocaleString(kind, receiver, locales := unset, options := unset, *) {
    if kind == "Number"
        value := ts_runtime_scalarValueOf(kind, receiver)
    else {
        value := receiver is ts_runtime_PrimitiveBox ? receiver.Value : receiver
        if !(value is ts_runtime_BigInt)
            throw TypeError("Incompatible receiver for BigInt")
    }
    return ts_runtime_intlNumericString(value, locales?, options?)
}`
