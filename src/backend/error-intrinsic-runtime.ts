import { errorConstructors } from '../error-intrinsics.js'

const entries = Object.entries(errorConstructors).map(([label, native]) => `"${label}", ${native}`).join(', ')

export const errorIntrinsicRuntime = `ts_runtime_errorIntrinsic(label) => ts_runtime_installedPrototype(label).ts_runtime_originalConstructor

ts_runtime_installErrors() {
    nativeClasses := Map(${entries})
    for label in [${Object.keys(errorConstructors).map(label => `"${label}"`).join(', ')}] {
        nativeClass := nativeClasses[label]
        implementation := ts_runtime_createError.Bind(nativeClass)
        constructor := ts_runtime_IntrinsicFunction(label, label == "SuppressedError" ? 3.0 : label == "AggregateError" ? 2.0 : 1.0,
            implementation, implementation)
        constructor.NativeErrorClass := nativeClass
        prototype := ts_runtime_builtInPrototype(label)
        ts_runtime_intrinsicProperty(constructor, "prototype", prototype, false, false)
        ts_runtime_intrinsicProperty(prototype, "constructor", constructor)
        ts_runtime_intrinsicProperty(prototype, "name", label)
        ts_runtime_intrinsicProperty(prototype, "message", "")
        if label != "Error" {
            constructor.PrototypeLink := ts_runtime_errorIntrinsic("Error")
            prototype.PrototypeLink := constructor.PrototypeLink["prototype"]
        } else
            ts_runtime_intrinsicProperty(prototype, "toString",
                ts_runtime_IntrinsicFunction("toString", 0.0, ts_runtime_errorToString, false, true), true, true)
        prototype.ts_runtime_originalConstructor := constructor
    }
}

ts_runtime_errorIntrinsicLabel(value) {
    switch Type(value) {
        ${Object.entries(errorConstructors).map(([label, native]) =>
          `case "${native}": return "${label}"`).join('\n        ')}
        case "UnsetItemError": return "ReferenceError"
        default: return ""
    }
}

ts_runtime_errorInstanceProperty(error, key) {
    if error is ts_runtime_RecordData
        return error[key]
    if HasProp(error, "ts_runtime_errorFields") {
        if key == "constructor"
            return ts_runtime_readClassSlot(error, "ts_runtime_constructorMember")
        return ts_runtime_errorProperty(error, key)
    }
    label := ts_runtime_errorIntrinsicLabel(error)
    if label != ""
        return key == "constructor" ? ts_runtime_errorIntrinsic(label) : ts_runtime_errorProperty(error, key)
    return ts_runtime_readClassSlot(error, ts_runtime_memberKey(key))
}`
