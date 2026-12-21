export const importMetaRuntime = `ts_runtime_importMeta(moduleIndex) {
    static modules := Map()
    if !modules.Has(moduleIndex) {
        metadata := ts_runtime_RecordMap()
        metadata.PrototypeLink := ts_runtime_null()
        modules[moduleIndex] := metadata
    }
    return modules[moduleIndex]
}`

export const moduleRuntime = `class ts_runtime_Module {
    __New(path, initialize, asynchronous, dependencies, component) {
        this.Path := path
        this.Initialize := initialize
        this.Async := asynchronous
        this.Dependencies := dependencies
        this.Component := component
        this.Completion := ts_runtime_Promise()
        this.Requested := false
        this.Visiting := false
        this.Failure := 0
        this.Remaining := 0
        this.Importers := []
    }
}

class ts_runtime_ModuleComponent {
    __New() {
        this.Completion := ts_runtime_Promise()
        this.Failure := 0
        this.Importers := []
        this.Pending := 0
    }
}

class ts_runtime_ModuleGraph {
    __New(modules) {
        this.Modules := modules
        this.Order := []
        components := Map()
        for module in modules {
            id := Integer(module.Component)
            if !id
                continue
            if !components.Has(id)
                components[id] := ts_runtime_ModuleComponent()
            module.Component := components[id]
            module.Component.Pending += 1
        }
    }

    Request(module) {
        if module.Requested || this.Result(module).Completion.State == 2
            return
        module.Requested := true
        module.Visiting := true
        for dependency in module.Dependencies {
            upstream := this.Modules[Integer(dependency)]
            if upstream.Visiting
                continue
            this.Request(upstream)
            source := this.Result(upstream)
            if source.Completion.State == 2 {
                module.Visiting := false
                this.Fail(module, source.Completion.Value, source.Failure)
                return
            }
            if source == module.Component
                source := upstream
            if !source.Completion.State {
                module.Remaining += 1
                source.Importers.Push(module)
            }
        }
        module.Visiting := false
        if module.Remaining
            this.Order.Push(module)
        else
            this.Start(module)
    }

    Start(module) {
        try {
            if module.Async
                ts_runtime_asyncRun(module.Initialize).Subscribe(ObjBindMethod(this, "OnSettled", module))
            else {
                module.Initialize.Call()
                this.Complete(module)
            }
        } catch Any as failure {
            this.Fail(module, failure, module)
        }
    }

    OnSettled(module, state, value) {
        if state == 2 {
            this.Fail(module, value, module)
            return
        }
        this.Complete(module)
        this.DrainReady()
    }

    DrainReady() {
        waiting := []
        for module in this.Order {
            if module.Completion.State || this.Result(module).Completion.State == 2
                continue
            if module.Remaining
                waiting.Push(module)
            else
                this.Start(module)
        }
        this.Order := waiting
    }

    Complete(module) {
        if this.Result(module).Completion.State == 2
            return
        this.Resolve(module)
        if IsObject(module.Component) {
            module.Component.Pending -= 1
            if !module.Component.Pending
                this.Resolve(module.Component)
        }
    }

    Resolve(source) {
        source.Completion.Resolve(ts_runtime_undefined())
        for importer in source.Importers
            importer.Remaining -= 1
        source.Importers := []
    }

    Fail(module, failure, origin) {
        this.Reject(module, failure, origin)
        if IsObject(module.Component)
            this.Reject(module.Component, failure, origin)
    }

    Reject(source, failure, origin) {
        if source.Completion.State
            return
        source.Failure := origin
        source.Completion.Reject(failure)
        for importer in source.Importers
            this.Fail(importer, failure, origin)
        source.Importers := []
    }

    Result(module) => IsObject(module.Component) ? module.Component : module

    Import(index, getNamespace) {
        module := this.Modules[Integer(index)]
        promise := ts_runtime_Promise()
        ts_runtime_asyncQueue(load)
        return promise

        load() {
            this.Request(module)
            this.Result(module).Completion.Subscribe(deliver)
        }

        deliver(state, value) {
            if state == 2 {
                promise.Reject(value)
                return
            }
            try promise.Resolve(getNamespace.Call())
            catch Any as error
                promise.Reject(error)
        }
    }
}

ts_runtime_importSpecifier(specifier, targets*) {
    try {
        specifier := ts_runtime_stringCoerce(specifier)
        for target in targets {
            if specifier == target[1]
                return ts_runtime_importModule(target[2], target[3])
        }
        throw TypeError("No bundled module for " . specifier)
    } catch Any as error {
        return ts_runtime_promiseReject(error)
    }
}

ts_runtime_moduleSystem(graph := unset) {
    static installed
    if IsSet(graph)
        installed := graph
    return installed
}

ts_runtime_evaluateModules(modules, entryIndex) {
    graph := ts_runtime_moduleSystem(ts_runtime_ModuleGraph(modules))
    entry := modules[Integer(entryIndex)]
    graph.Request(entry)
    result := graph.Result(entry)
    if result.Completion.State == 2
        reportFailure(2, result.Completion.Value)
    else if !result.Completion.State
        result.Completion.Subscribe(reportFailure)

    reportFailure(state, failure) {
        if state != 2
            return
        observer := ts_runtime_moduleErrorObserver()
        if observer
            observer.Call(failure)
        detail := failure is Error ? Type(failure) : "[thrown value]"
        try {
            message := failure is Error ? ts_runtime_errorProperty(failure, "message") : failure
            if message != ts_runtime_undefined()
                detail := ts_runtime_stringCoerce(message)
        }
        if failure is Error && HasProp(failure, "Line")
            detail .= " (AHK line " failure.Line ")"
        FileAppend("Module evaluation failed in " result.Failure.Path ": " detail Chr(10), "**", "UTF-8-RAW")
        ExitApp(1)
    }
}

ts_runtime_moduleErrorObserver(value := unset) {
    static observer := false
    if IsSet(value)
        observer := value
    return observer
}

ts_runtime_importModule(index, getNamespace) => ts_runtime_moduleSystem().Import(index, getNamespace)`

export const importAttributesRuntime = `ts_runtime_importAttributes(specifier, options, targets*) {
    try {
        specifier := ts_runtime_stringCoerce(specifier)
        attributes := ts_runtime_readImportAttributes(options)
        for target in targets {
            if specifier != target[1]
                continue
            return ts_runtime_importWithAttributes(target, attributes)
        }
        throw TypeError("No bundled module for " . specifier)
    } catch Any as error {
        return ts_runtime_promiseReject(error)
    }
}

ts_runtime_importWithAttributes(target, attributes) {
    if attributes != target[4]
        throw TypeError(target[4] ? "JSON imports require type: json" : "Import attributes are unsupported for TypeScript modules")
    return ts_runtime_importModule(target[2], target[3])
}

ts_runtime_readImportAttributes(options) {
    undefined := ts_runtime_undefined()
    if options == undefined
        return false
    if !ts_runtime_isObjectValue(options)
        throw TypeError("Import options must be an object")
    attributes := ts_runtime_dynamicRead(options, "with")
    if attributes == undefined
        return false
    if !ts_runtime_isObjectValue(attributes)
        throw TypeError("Import attributes must be an object")
    entries := []
    for key in ts_runtime_objectOwnKeys(attributes) {
        if ts_runtime_ownEnumerable(attributes, key)
            entries.Push([key, ts_runtime_dynamicRead(attributes, key)])
    }
    for entry in entries {
        if entry[1] != "type" || Type(entry[2]) != "String" || entry[2] != "json"
            throw TypeError("Unsupported import attribute " . entry[1])
    }
    return entries.Length > 0
}`

export const importProjectRuntime = `ts_runtime_importProject(specifier, options, lookup) {
    try {
        specifier := ts_runtime_normalizeImportSpecifier(ts_runtime_stringCoerce(specifier))
        attributes := ts_runtime_readImportAttributes(options)
        targets := lookup.Call()
        target := targets.Has(specifier) ? targets[specifier] : ts_runtime_matchImportAlias(specifier, targets.AliasPatterns)
        if !target
            throw TypeError("No bundled module for " . specifier)
        return ts_runtime_importWithAttributes(target, attributes)
    } catch Any as error {
        return ts_runtime_promiseReject(error)
    }
}

ts_runtime_matchImportAlias(specifier, patterns) {
    if Type(specifier) != "String" || RegExMatch(specifier, "^(?:\\.\\.?(?:/|$)|/|[A-Za-z]:)")
        return false
    length := StrLen(specifier)
    for pattern in patterns {
        prefixLength := StrLen(pattern[1])
        suffixLength := StrLen(pattern[2])
        if length >= prefixLength + suffixLength &&
            (prefixLength == 0 || SubStr(specifier, 1, prefixLength) == pattern[1]) &&
            (suffixLength == 0 || SubStr(specifier, length - suffixLength + 1) == pattern[2])
            return pattern[3]
    }
    return false
}

ts_runtime_normalizeImportSpecifier(specifier) {
    if Type(specifier) != "String" || !(SubStr(specifier, 1, 2) == "./" || SubStr(specifier, 1, 3) == "../")
        return specifier
    parts := []
    for part in StrSplit(specifier, "/") {
        if part == "" || part == "."
            continue
        if part == ".." && parts.Length && parts[-1] != ".."
            parts.Pop()
        else
            parts.Push(part)
    }
    normalized := parts.Length && parts[1] == ".." ? "" : "./"
    for index, part in parts
        normalized .= (index == 1 ? "" : "/") . part
    return parts.Length && SubStr(specifier, -1) == "/" ? normalized . "/" : normalized
}`

export const moduleNamespaceRuntime = `class ts_runtime_ModuleNamespace extends ts_runtime_RecordMap {
    __New(pairs*) {
        super.__New()
        this.PrototypeLink := ts_runtime_null()
        this.LexicalKeys := true
        this.Extensible := false
        this.Getters := Map()
        Loop pairs.Length // 2 {
            index := A_Index * 2 - 1
            key := pairs[index]
            this.Order.Push(key)
            this.Getters[key] := pairs[index + 1]
            this.Attributes[key] := {Configurable: false, Enumerable: true, Writable: true}
        }
        tag := ts_runtime_wellKnownSymbol("toStringTag")
        this.Order.Push(tag)
        this.Getters[tag] := (*) => "Module"
        this.Attributes[tag] := {Configurable: false, Enumerable: false, Writable: false}
    }

    __Item[key] {
        get => this.Getters.Has(key) ? this.Getters[key].Call() : ts_runtime_undefined()
        set => this.SetData(key, value)
    }

    HasOwnKey(key) => this.Getters.Has(key)

    IsEnumerable(key) {
        ; Reading the export descriptor also checks lexical initialization.
        value := this[key]
        return super.IsEnumerable(key)
    }

    ReadOwn(key, receiver) => this[key]

    TrySet(key, value, receiver) => false

    DefineProperty(key, changes) {
        if !this.HasOwnKey(key)
            return false
        flags := this.Attributes[key]
        if changes.Get("configurable", false) || changes.Has("get") || changes.Has("set") ||
            changes.Get("enumerable", flags.Enumerable) != flags.Enumerable ||
            changes.Get("writable", flags.Writable) != flags.Writable
            return false
        return !changes.Has("value") || ts_runtime_sameValue(changes["value"], this[key])
    }

    SetData(key, value) {
        throw TypeError("A module namespace cannot be assigned")
    }

    Delete(key) {
        if this.Has(key)
            throw TypeError("A module export cannot be deleted")
    }
}

ts_runtime_getModuleNamespace(key, pairs*) {
    static namespaces := Map()
    if !namespaces.Has(key)
        namespaces[key] := ts_runtime_ModuleNamespace(pairs*)
    return namespaces[key]
}`
