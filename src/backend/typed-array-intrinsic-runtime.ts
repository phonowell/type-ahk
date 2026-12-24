import { installMethods } from './method-table.js'
import { typedArrays, typedArrayOperations, typedArrayDirectMethods } from '../typed-arrays.js'

const arities: Readonly<Record<string, number>> = {
  at: 1, copyWithin: 2, entries: 0, keys: 0, reverse: 0, slice: 2,
  subarray: 2, toLocaleString: 0, toReversed: 0, values: 0, with: 2,
}
export function typedArrayIntrinsic(keys?: ReadonlySet<string>, constructors?: ReadonlySet<string>) {
  const labels = Object.keys(typedArrays)
  const selected = labels.filter(label => constructors?.has(label))
  const nativeClasses = (selected.length ? selected : labels).map(label => `"${label}", ts_runtime_${label}`).join(', ')
  // @@iterator aliases values, and Array.prototype.toString reads join.
  const fields = ['buffer', 'byteLength', 'byteOffset', 'length']
    .filter(key => !keys || key === 'length' || keys.has(key))
    .map(key => `"${key}", "${key[0]!.toUpperCase() + key.slice(1)}"`).join(', ')
  const operations = [...typedArrayOperations, ...typedArrayDirectMethods.keys()]
    .filter(key => !keys || key === 'values' || key === 'join' || keys.has(key))
  const methods = installMethods('prototype', operations.map(key => {
    const implementation = typedArrayOperations.has(key)
      ? `ts_runtime_typedArrayOperation.Bind("${key}")`
      : `ts_runtime_typedArrayNativeMethod.Bind(${typedArrayDirectMethods.get(key)})`
    return [key, arities[key] ?? 1, implementation]
  }))
  return `ts_runtime_typedArrayIntrinsic(label) => ts_runtime_installedPrototype(label).ts_runtime_originalConstructor

ts_runtime_installTypedArrays() {
    for label, nativeClass in Map(${nativeClasses}) {
        constructor := ts_runtime_IntrinsicFunction(label, 3.0, ts_runtime_typedArrayRequiresNew, nativeClass)
        constructor.NativeClass := nativeClass
        constructor.PrototypeLink := ts_runtime_typedArrayBaseIntrinsic()
        prototype := ts_runtime_builtInPrototype(label)
        prototype.PrototypeLink := ts_runtime_builtInPrototype("TypedArray")
        size := Float(nativeClass.Prototype.Width)
        ts_runtime_intrinsicProperty(constructor, "BYTES_PER_ELEMENT", size, false, false)
        ts_runtime_intrinsicProperty(constructor, "prototype", prototype, false, false)
        ts_runtime_intrinsicProperty(prototype, "BYTES_PER_ELEMENT", size, false, false)
        ts_runtime_intrinsicProperty(prototype, "constructor", constructor)
        prototype.ts_runtime_originalConstructor := constructor
    }
}

ts_runtime_typedArrayBaseIntrinsic() {
    static constructor := ts_runtime_newTypedArrayBase()
    return constructor
}

ts_runtime_newTypedArrayBase() {
    constructor := ts_runtime_IntrinsicFunction("TypedArray", 0.0, ts_runtime_typedArrayRequiresNew, ts_runtime_typedArrayAbstractConstruct)
    prototype := ts_runtime_builtInPrototype("TypedArray")
    ts_runtime_intrinsicProperty(constructor, "prototype", prototype, false, false)
    ts_runtime_intrinsicProperty(prototype, "constructor", constructor)
${!keys || keys.has('from') ? `    ts_runtime_intrinsicProperty(constructor, "from",
        ts_runtime_IntrinsicFunction("from", 1.0, ts_runtime_typedArrayFrom, false, true), true, true)` : ''}
${!keys || keys.has('of') ? `    ts_runtime_intrinsicProperty(constructor, "of",
        ts_runtime_IntrinsicFunction("of", 0.0, ts_runtime_typedArrayOf, false, true), true, true)` : ''}
    for key, field in Map(${fields}) {
        getter := ts_runtime_IntrinsicFunction("get " . key, 0.0, ts_runtime_typedArrayReadField.Bind(field), false, true)
        prototype.StoreDescriptor(key, Map("get", getter, "set", ts_runtime_undefined(), "configurable", true, "enumerable", false))
    }
    tag := ts_runtime_IntrinsicFunction("get [Symbol.toStringTag]", 0.0, ts_runtime_typedArrayTag, false, true)
    prototype.StoreDescriptor(ts_runtime_wellKnownSymbol("toStringTag"),
        Map("get", tag, "set", ts_runtime_undefined(), "configurable", true, "enumerable", false))
    species := ts_runtime_IntrinsicFunction("get [Symbol.species]", 0.0, ts_runtime_typedArraySpecies, false, true)
    constructor.StoreDescriptor(ts_runtime_wellKnownSymbol("species"),
        Map("get", species, "set", ts_runtime_undefined(), "configurable", true, "enumerable", false))
${methods}
    ts_runtime_intrinsicProperty(prototype, "toString", ts_runtime_arrayToStringIntrinsic())
    ts_runtime_intrinsicProperty(prototype, ts_runtime_wellKnownSymbol("iterator"), prototype["values"])
    return constructor
}

ts_runtime_typedArrayNativeMethod(method, receiver, args*) {
    if !(receiver is ts_runtime_TypedArray)
        throw TypeError("Expected a typed array receiver")
    return method(receiver, args*)
}

ts_runtime_typedArrayTag(receiver, *) {
    return receiver is ts_runtime_TypedArray ? receiver.ts_runtime_jsTypedArrayName : ts_runtime_undefined()
}

ts_runtime_typedArraySpecies(receiver, *) => receiver

ts_runtime_typedArrayRequiresNew(*) {
    throw TypeError("Typed array constructor requires new")
}

ts_runtime_typedArrayAbstractConstruct(*) {
    throw TypeError("TypedArray is an abstract constructor")
}

ts_runtime_typedConstruct(constructor, args*) {
    result := ts_runtime_construct(constructor, args*)
    if !(result is ts_runtime_TypedView) || result.OutOfBounds()
        throw TypeError("Incompatible typed array constructor result")
    if args.Length == 1 && Type(args[1]) == "Float" && result.Count < args[1]
        throw TypeError("Typed array constructor returned a short result")
    return result
}

ts_runtime_typedSpeciesCreate(view, args*) {
    builtin := ts_runtime_typedArrayIntrinsic(view.ts_runtime_jsTypedArrayName)
    result := ts_runtime_typedConstruct(ts_runtime_speciesConstructor(view, builtin), args*)
    if result.IsBigInteger() != view.IsBigInteger()
        throw TypeError("Cannot mix Number and BigInt typed arrays")
    return result
}

ts_runtime_typedArrayFrom(receiver, source := unset, mapper := unset, context := unset, *) {
    if !ts_runtime_isConstructor(receiver)
        throw TypeError("Expected a typed array constructor")
    source := source ?? ts_runtime_undefined()
    if ts_runtime_isNullish(source)
        throw TypeError("TypedArray.from requires an iterable or array-like value")
    mapper := mapper ?? ts_runtime_undefined()
    if mapper != ts_runtime_undefined()
        ts_runtime_requireArrayCallback(mapper)
    factory := ts_runtime_dynamicRead(source, ts_runtime_wellKnownSymbol("iterator"))
    if !ts_runtime_isNullish(factory) {
        iterator := ts_runtime_ProtocolIterator(ts_runtime_iteratorResult(ts_runtime_dynamicInvoke(factory, source)))
        values := []
        Loop {
            step := iterator.Next()
            if ts_runtime_iteratorDone(step)
                break
            values.Push(ts_runtime_iteratorValue(step))
        }
        count := values.Length
    } else
        count := ts_runtime_arrayLikeLength(source)
    result := ts_runtime_typedConstruct(receiver, Float(count))
    Loop count {
        index := A_Index - 1
        item := IsSet(values) ? values[A_Index] : ts_runtime_arrayLikeGet(source, index)
        if mapper != ts_runtime_undefined()
            item := ts_runtime_dynamicInvoke(mapper, context ?? ts_runtime_undefined(), item, Float(index))
        result.Write(index, item)
    }
    return result
}

ts_runtime_typedArrayOf(receiver, args*) {
    result := ts_runtime_typedConstruct(receiver, Float(args.Length))
    for index, item in args
        result.Write(index - 1, item)
    return result
}

ts_runtime_typedArrayReadField(field, receiver, *) {
    if !(receiver is ts_runtime_TypedArray)
        throw TypeError("Expected a typed array receiver")
    return receiver.%field%
}`
}

export const typedArrayIntrinsicRuntime = typedArrayIntrinsic()
