import { binaryStorageConstructors, bufferMethods, dataViewTypes } from '../binary-storage.js'

export function binaryIntrinsic(keys?: ReadonlySet<string>, constructors?: ReadonlySet<string>) {
  // Every typed view may expose its implicit ArrayBuffer.
  const labels = [...binaryStorageConstructors].filter(label =>
    !constructors || label === 'ArrayBuffer' || constructors.has(label))
  const natives = labels.map(label => `"${label}", ts_runtime_${label}`).join(', ')
  const wants = (key: string) => !keys || keys.has(key)
  const entries = [...dataViewTypes].flatMap(([name, [type, size]]) =>
    (['get', 'set'] as const).filter(prefix => wants(prefix + name)).map(prefix => {
      const operation = prefix === 'get' ? 'Read' : 'Write'
      return `            ["${prefix + name}", ${prefix === 'get' ? 1 : 2}.0, ts_runtime_DataView_${operation}, "${type}", ${size}]`
    }),
  )
  const methods = entries.length ? `        for spec in [
${entries.join(',\n')}
        ] {
            operation := ts_runtime_viewOperation.Bind(native, spec[3], spec[4], spec[5])
            ts_runtime_installBinaryMethod(prototype, spec[1], spec[2], operation)
        }` : ''
  function install(key: string, arity: number) {
    return wants(key) ? `ts_runtime_installBinaryMethod(prototype, "${key}", ${arity}.0, ts_runtime_binaryMethod.Bind(native, ${bufferMethods.get(key)}))` : ''
  }
  return `ts_runtime_binaryIntrinsic(label) => ts_runtime_installedPrototype(label).ts_runtime_originalConstructor

ts_runtime_installBuffers() {
    for label, native in Map(${natives})
        ts_runtime_installBuffer(label, native)
}

ts_runtime_installBuffer(label, native) {
    constructor := ts_runtime_IntrinsicFunction(label, 1.0, ts_runtime_binaryRequiresNew, native)
    constructor.NativeClass := native
    prototype := ts_runtime_builtInPrototype(label)
    prototype.ts_runtime_originalConstructor := constructor
    ts_runtime_intrinsicProperty(constructor, "prototype", prototype, false, false)
    ts_runtime_intrinsicProperty(prototype, "constructor", constructor)
    ts_runtime_intrinsicProperty(prototype, ts_runtime_wellKnownSymbol("toStringTag"), label, false, true)
${wants('byteLength') ? '    ts_runtime_installBinaryGetter(prototype, native, "byteLength", "ByteLength")' : ''}
${labels.includes('DataView') ? `    if label == "DataView" {
${wants('buffer') ? '        ts_runtime_installBinaryGetter(prototype, native, "buffer", "Buffer")' : ''}
${wants('byteOffset') ? '        ts_runtime_installBinaryGetter(prototype, native, "byteOffset", "ByteOffset")' : ''}
${methods}
        return
    }` : ''}
    getter := ts_runtime_IntrinsicFunction("get [Symbol.species]", 0.0, ts_runtime_binarySpecies, false, true)
    constructor.StoreDescriptor(ts_runtime_wellKnownSymbol("species"),
        Map("get", getter, "set", ts_runtime_undefined(), "enumerable", false, "configurable", true))
${wants('maxByteLength') ? '    ts_runtime_installBinaryGetter(prototype, native, "maxByteLength", "MaxByteLength")' : ''}
    ${install('slice', 2)}
    if label == "ArrayBuffer" {
${wants('isView') ? '        ts_runtime_intrinsicProperty(constructor, "isView", ts_runtime_IntrinsicFunction("isView", 1.0, ts_runtime_isView))' : ''}
${wants('resizable') ? '        ts_runtime_installBinaryGetter(prototype, native, "resizable", "Resizable")' : ''}
${wants('detached') ? '        ts_runtime_installBinaryGetter(prototype, native, "detached", "Detached")' : ''}
        ${install('resize', 1)}
        ${install('transfer', 0)}
        ${install('transferToFixedLength', 0)}
${labels.includes('SharedArrayBuffer') ? `    } else {
${wants('growable') ? '        ts_runtime_installBinaryGetter(prototype, native, "growable", "Growable")' : ''}
        ${install('grow', 1)}` : ''}
    }
}

ts_runtime_installBinaryMethod(prototype, key, length, implementation) {
    ts_runtime_intrinsicProperty(prototype, key, ts_runtime_IntrinsicFunction(key, length, implementation, false, true))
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
    return method(receiver, args*)
}

ts_runtime_viewOperation(native, method, type, size, receiver, args*) {
    return ts_runtime_binaryMethod(native, method, receiver, type, size, args*)
}`
}

export const binaryIntrinsicRuntime = binaryIntrinsic()
