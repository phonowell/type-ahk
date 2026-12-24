import { mathConstants, mathMethods } from '../math-intrinsics.js'

const constants = [...mathConstants].map(([key, value]) =>
  `    ts_runtime_intrinsicProperty(object, "${key}", Float("${value}"), false, false)`).join('\n')

const methods = [...mathMethods].map(([key, length]) =>
  `    ts_runtime_intrinsicProperty(object, "${key}", ts_runtime_IntrinsicFunction("${key}", ${length}.0, ts_runtime_math.Bind("${key}")))`).join('\n')

export const mathObjectRuntime = `ts_runtime_mathObject() {
    static instance := ts_runtime_newMathObject()
    return instance
}

ts_runtime_newMathObject() {
    object := ts_runtime_RecordMap()
${constants}
${methods}
    ts_runtime_intrinsicProperty(object, ts_runtime_wellKnownSymbol("toStringTag"), "Math", false, true)
    return object
}

ts_runtime_mathMethod(key) {
    object := ts_runtime_mathObject()
    return ts_runtime_bindReceiver(object[key], object)
}`

export const intrinsicFunctionRuntime = `class ts_runtime_IntrinsicFunction extends ts_runtime_RecordMap {
    __New(label, arity, implementation, constructorBody := false, usesReceiver := false) {
        super.__New()
        this.Implementation := implementation
        this.ConstructorBody := constructorBody
        if usesReceiver
            this.DefineProp("ts_runtime_receiverBody", {Value: implementation})
        this.PrototypeLink := ts_runtime_builtInPrototype("Function")
        ts_runtime_intrinsicProperty(this, "length", arity, false, true)
        ts_runtime_intrinsicProperty(this, "name", label, false, true)
    }

    Call(args*) {
        if ObjHasOwnProp(this, "ts_runtime_receiverBody")
            return this.Implementation.Call(ts_runtime_undefined(), args*)
        return this.Implementation.Call(args*)
    }

    Construct(args*) {
        if !this.ConstructorBody
            throw TypeError("Value is not a constructor")
        return this.ConstructorBody.Call(args*)
    }
}

ts_runtime_rejectPrimitiveConstruction(*) {
    throw TypeError("This primitive constructor cannot be invoked with new")
}

ts_runtime_intrinsicProperty(object, key, value, writable := true, configurable := true) {
    object.StoreDescriptor(key, Map("value", value, "writable", writable,
        "enumerable", false, "configurable", configurable))
}`
