export const moduleRuntime = `class ts_runtime_Module {
    __New(path, initialize, asynchronous, dependencies) {
        this.Path := path
        this.Initialize := initialize
        this.Async := asynchronous
        this.Dependencies := dependencies
        this.Started := false
        this.Remaining := dependencies.Length
        this.Importers := []
    }
}

ts_runtime_evaluateModules(modules) {
    for module in modules {
        for dependency in module.Dependencies
            modules[Integer(dependency)].Importers.Push(module)
    }
    startReady()

    startReady() {
        for module in modules {
            if module.Started || module.Remaining
                continue
            module.Started := true
            try {
                if module.Async
                    ts_runtime_asyncRun(module.Initialize).Subscribe(onSettled.Bind(module))
                else {
                    module.Initialize.Call()
                    complete(module)
                }
            } catch Any as failure {
                reportFailure(module, failure)
            }
        }
    }

    onSettled(module, state, value) {
        if state == 2
            reportFailure(module, value)
        complete(module)
        startReady()
    }

    complete(module) {
        for importer in module.Importers
            importer.Remaining -= 1
    }

    reportFailure(module, failure) {
        if failure is Error
            detail := failure.Message " (AHK line " failure.Line ")"
        else
            detail := ts_runtime_toString(failure)
        FileAppend("Module evaluation failed in " module.Path ": " detail Chr(10), "**", "UTF-8-RAW")
        ExitApp(1)
    }
}`

export const moduleNamespaceRuntime = `class ts_runtime_ModuleNamespace extends ts_runtime_RecordMap {
    __New(pairs*) {
        super.__New()
        this.LexicalKeys := true
        this.Getters := Map()
        Loop pairs.Length // 2 {
            index := A_Index * 2 - 1
            key := pairs[index]
            this.Order.Push(key)
            this.Getters[key] := pairs[index + 1]
        }
    }

    __Item[key] {
        get => this.Getters.Has(key) ? this.Getters[key].Call() : ts_runtime_undefined()
        set => this.SetData(key, value)
    }

    Has(key) => this.Getters.Has(key)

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
