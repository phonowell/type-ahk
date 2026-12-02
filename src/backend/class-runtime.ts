export const classRuntime = `ts_runtime_createClass(base) {
    classValue := Object()
    prototype := Object()
    ObjSetBase(classValue, base)
    ObjSetBase(prototype, base.Prototype)
    classValue.DefineProp("Prototype", {Value: prototype})
    classValue.DefineProp("Call", {Call: ts_runtime_constructClass})
    return classValue
}

ts_runtime_constructClass(classValue, args*) {
    instance := Object()
    ObjSetBase(instance, classValue.Prototype)
    instance.__New(args*)
    return instance
}

ts_runtime_defineClassMethod(target, key, callback) {
    target.DefineProp(key, {Call: callback})
}

ts_runtime_defineClassAccessor(target, key, getter, setter) {
    descriptor := {}
    if IsObject(getter)
        descriptor.Get := getter
    if IsObject(setter)
        descriptor.Set := setter
    target.DefineProp(key, descriptor)
}

ts_runtime_superMethod(home, receiver, key) {
    superclass := ObjGetBase(home)
    while IsObject(superclass) {
        if superclass.HasOwnProp(key) {
            descriptor := superclass.GetOwnPropDesc(key)
            if descriptor.HasOwnProp("Call")
                return descriptor.Call.Bind(receiver)
            if descriptor.HasOwnProp("Get")
                return descriptor.Get.Call(receiver)
            if descriptor.HasOwnProp("Value")
                return descriptor.Value
            break
        }
        superclass := ObjGetBase(superclass)
    }
    return ts_runtime_undefined()
}`
