import { dataViewTypes } from '../binary-storage.js'

const methods = [...dataViewTypes].flatMap(([name, [type, size]]) =>
  [[`get${name}`, 'Read', 1], [`set${name}`, 'Write', 2]].map(([key, operation, arity]) =>
    `        ts_runtime_installBinaryMethod(prototype, "${key}", ${arity}.0, ts_runtime_viewOperation.Bind(native, "${operation}", "${type}", ${size}))`),
).join('\n')

export const binaryIntrinsicRuntime = `ts_runtime_binaryIntrinsic(label) {
    static constructors := Map()
    if !constructors.Has(label)
        constructors[label] := ts_runtime_newBinaryIntrinsic(label)
    return constructors[label]
}

ts_runtime_newBinaryIntrinsic(label) {
    native := label == "DataView" ? ts_runtime_DataView : label == "ArrayBuffer" ? ts_runtime_ArrayBuffer : ts_runtime_SharedArrayBuffer
    constructor := ts_runtime_IntrinsicFunction(label, 1.0, ts_runtime_binaryRequiresNew, native)
    constructor.NativeClass := native
    prototype := ts_runtime_builtInPrototype(label)
    ts_runtime_intrinsicProperty(constructor, "prototype", prototype, false, false)
    ts_runtime_intrinsicProperty(prototype, "constructor", constructor, true, true)
    ts_runtime_intrinsicProperty(prototype, ts_runtime_wellKnownSymbol("toStringTag"), label, false, true)
    ts_runtime_installBinaryGetter(prototype, native, "byteLength", "ByteLength")
    if label == "DataView" {
        ts_runtime_installBinaryGetter(prototype, native, "buffer", "Buffer")
        ts_runtime_installBinaryGetter(prototype, native, "byteOffset", "ByteOffset")
${methods}
        return constructor
    }
    getter := ts_runtime_IntrinsicFunction("get [Symbol.species]", 0.0, ts_runtime_binarySpecies, false, true)
    constructor.StoreDescriptor(ts_runtime_wellKnownSymbol("species"),
        Map("get", getter, "set", ts_runtime_undefined(), "enumerable", false, "configurable", true))
    ts_runtime_installBinaryGetter(prototype, native, "maxByteLength", "MaxByteLength")
    ts_runtime_installBinaryMethod(prototype, "slice", 2.0, ts_runtime_binaryMethod.Bind(native, "Slice"))
    if label == "ArrayBuffer" {
        ts_runtime_intrinsicProperty(constructor, "isView", ts_runtime_IntrinsicFunction("isView", 1.0, ts_runtime_isView), true, true)
        ts_runtime_installBinaryGetter(prototype, native, "resizable", "Resizable")
        ts_runtime_installBinaryGetter(prototype, native, "detached", "Detached")
        for key, method in Map("resize", "Resize", "transfer", "Transfer", "transferToFixedLength", "TransferToFixedLength")
            ts_runtime_installBinaryMethod(prototype, key, key == "resize" ? 1.0 : 0.0, ts_runtime_binaryMethod.Bind(native, method))
    } else {
        ts_runtime_installBinaryGetter(prototype, native, "growable", "Growable")
        ts_runtime_installBinaryMethod(prototype, "grow", 1.0, ts_runtime_binaryMethod.Bind(native, "Grow"))
    }
    return constructor
}

ts_runtime_installBinaryMethod(prototype, key, length, implementation) {
    ts_runtime_intrinsicProperty(prototype, key, ts_runtime_IntrinsicFunction(key, length, implementation, false, true), true, true)
}

ts_runtime_installBinaryGetter(prototype, native, key, field) {
    getter := ts_runtime_IntrinsicFunction("get " . key, 0.0, ts_runtime_binaryField.Bind(native, field), false, true)
    prototype.StoreDescriptor(key, Map("get", getter, "set", ts_runtime_undefined(), "enumerable", false, "configurable", true))
}

ts_runtime_binaryRequiresNew(*) {
    throw TypeError("Binary storage constructor requires new")
}

ts_runtime_binarySpecies(receiver, *) => receiver

ts_runtime_binaryField(native, field, receiver, *) {
    if !(receiver is native)
        throw TypeError("Incompatible binary storage receiver")
    return receiver.%field%
}

ts_runtime_binaryMethod(native, method, receiver, args*) {
    if !(receiver is native)
        throw TypeError("Incompatible binary storage receiver")
    return receiver.%method%(args*)
}

ts_runtime_viewOperation(native, method, type, size, receiver, args*) {
    return ts_runtime_binaryMethod(native, method, receiver, type, size, args*)
}`
