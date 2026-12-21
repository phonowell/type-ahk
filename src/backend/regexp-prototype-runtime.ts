const flagProperties = [
  ['hasIndices', 'HasIndices', 'd'], ['global', 'Global', 'g'], ['ignoreCase', 'IgnoreCase', 'i'],
  ['multiline', 'Multiline', 'm'], ['dotAll', 'DotAll', 's'], ['unicode', 'Unicode', 'u'],
  ['unicodeSets', 'UnicodeSets', 'v'], ['sticky', 'Sticky', 'y'],
] as const

const flagGetters = flagProperties.map(([key, field]) =>
  `    ts_runtime_installRegExpGetter(prototype, "${key}", ts_runtime_regexpFlag.Bind(prototype, "${field}"))`,
).join('\n')

const flagKeys = flagProperties.map(([key]) => `"${key}"`).join(', ')
const flags = flagProperties.map(([, , flag]) => flag).join('')

export const regexpPrototypeRuntime = `ts_runtime_installRegExpPrototype(prototype) {
    ts_runtime_intrinsicProperty(prototype, "exec", ts_runtime_regexpBuiltinExec(), true, true)
    ts_runtime_intrinsicProperty(prototype, "compile",
        ts_runtime_IntrinsicFunction("compile", 2.0, ts_runtime_regexpCompile, false, true), true, true)
    for key, implementation in Map("test", ts_runtime_regexpTest, "toString", ts_runtime_regexpString)
        ts_runtime_intrinsicProperty(prototype, key, ts_runtime_IntrinsicFunction(key, key == "toString" ? 0.0 : 1.0,
            implementation, false, true), true, true)
${flagGetters}
    ts_runtime_installRegExpGetter(prototype, "source", ts_runtime_regexpSource.Bind(prototype))
    ts_runtime_installRegExpGetter(prototype, "flags", ts_runtime_regexpFlags)
    prototype.OriginalFlags := prototype.Accessors.Clone()
    for key, implementation in Map("match", ts_runtime_regexpMatch, "matchAll", ts_runtime_regexpMatchAll,
        "replace", ts_runtime_regexpReplace, "search", ts_runtime_regexpSearch, "split", ts_runtime_regexpSplit) {
        method := ts_runtime_IntrinsicFunction("[Symbol." . key . "]", key == "replace" || key == "split" ? 2.0 : 1.0,
            implementation, false, true)
        ts_runtime_intrinsicProperty(prototype, ts_runtime_wellKnownSymbol(key), method, true, true)
        if key == "replace"
            prototype.OriginalReplace := method
    }
}

ts_runtime_installRegExpGetter(prototype, key, implementation) {
    getter := ts_runtime_IntrinsicFunction("get " . key, 0.0, implementation, false, true)
    prototype.StoreDescriptor(key, Map("get", getter, "set", ts_runtime_undefined(), "enumerable", false, "configurable", true))
}

ts_runtime_regexpBuiltinExec() {
    static method := ts_runtime_IntrinsicFunction("exec", 1.0, ts_runtime_regexpExec, false, true)
    return method
}

ts_runtime_regexpCompile(receiver, pattern := unset, flags := unset, *) {
    if !(receiver is ts_runtime_RegExp)
        throw TypeError("RegExp.compile requires a regular expression")
    pattern := pattern ?? ts_runtime_undefined()
    if pattern is ts_runtime_RegExp && IsSet(flags) && flags != ts_runtime_undefined()
        throw TypeError("Flags cannot be supplied with a regular expression pattern")
    receiver.CopyPattern(ts_runtime_regexpCreate(pattern, flags?))
    receiver.LastIndex := 0.0
    return receiver
}

ts_runtime_regexpExec(receiver, input := unset, *) {
    if !(receiver is ts_runtime_RegExp)
        throw TypeError("RegExp.exec requires a regular expression")
    return receiver.Exec(ts_runtime_stringCoerce(input ?? ts_runtime_undefined()))
}

ts_runtime_regexpTest(receiver, input := unset, *) {
    if !ts_runtime_isObjectValue(receiver)
        throw TypeError("RegExp.test requires an object receiver")
    text := ts_runtime_stringCoerce(input ?? ts_runtime_undefined())
    exec := ts_runtime_dynamicRead(receiver, "exec")
    if receiver is ts_runtime_RegExp && (exec == ts_runtime_regexpBuiltinExec() || ts_runtime_typeOf(exec) != "function")
        return receiver.Test(text)
    return ts_runtime_regexpExecResult(receiver, text, exec) != ts_runtime_null()
}

ts_runtime_regexpExecResult(receiver, text, exec := unset) {
    exec := exec ?? ts_runtime_dynamicRead(receiver, "exec")
    if ts_runtime_typeOf(exec) != "function"
        return ts_runtime_regexpExec(receiver, text)
    result := ts_runtime_dynamicInvoke(exec, receiver, text)
    if result != ts_runtime_null() && !ts_runtime_isObjectValue(result)
        throw TypeError("RegExp exec must return an object or null")
    return result
}

ts_runtime_regexpLastIndex(pattern) {
    return Max(0, Min(9007199254740991, ts_runtime_toInteger(ts_runtime_dynamicRead(pattern, "lastIndex"))))
}

ts_runtime_regexpSpeciesConstructor(pattern) {
    return ts_runtime_speciesConstructor(pattern, ts_runtime_regexpIntrinsic())
}

ts_runtime_regexpString(receiver, *) {
    if !ts_runtime_isObjectValue(receiver)
        throw TypeError("RegExp.toString requires an object receiver")
    source := ts_runtime_stringCoerce(ts_runtime_dynamicRead(receiver, "source"))
    flags := ts_runtime_stringCoerce(ts_runtime_dynamicRead(receiver, "flags"))
    return "/" . source . "/" . flags
}

ts_runtime_regexpSource(prototype, receiver, *) {
    if receiver == prototype
        return "(?:)"
    if !(receiver is ts_runtime_RegExp)
        throw TypeError("RegExp.source requires a regular expression")
    return receiver.Source
}

ts_runtime_regexpFlag(prototype, field, receiver, *) {
    if receiver == prototype
        return ts_runtime_undefined()
    if !(receiver is ts_runtime_RegExp)
        throw TypeError("RegExp flag getter requires a regular expression")
    return receiver.%field%
}

ts_runtime_regexpStandardFlags(receiver) {
    if Type(receiver) != "ts_runtime_RegExp" || receiver.OwnProperties() || ObjHasOwnProp(receiver, "ts_runtime_prototypeOverride")
        return false
    prototype := receiver.ts_runtime_intrinsicPrototype()
    for key, descriptor in prototype.OriginalFlags {
        if prototype.Accessors.Get(key, false) != descriptor
            return false
    }
    return true
}

ts_runtime_regexpFlags(receiver, *) {
    if !ts_runtime_isObjectValue(receiver)
        throw TypeError("RegExp.flags requires an object receiver")
    if ts_runtime_regexpStandardFlags(receiver)
        return receiver.Flags
    result := ""
    for index, key in [${flagKeys}]
        if ts_runtime_truthy(ts_runtime_dynamicRead(receiver, key))
            result .= SubStr("${flags}", index, 1)
    return result
}`
