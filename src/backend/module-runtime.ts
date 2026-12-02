export const moduleRuntime = `class ts_runtime_Module {
    __New(path, initialize, asynchronous, dependencies) {
        this.Path := path
        this.Initialize := initialize
        this.Async := asynchronous
        this.Dependencies := dependencies
        this.Completion := ts_runtime_Promise()
        this.Requested := false
        this.Failure := 0
        this.Remaining := 0
        this.Importers := []
    }
}

class ts_runtime_ModuleGraph {
    __New(modules) {
        this.Modules := modules
        this.Order := []
    }

    Request(module) {
        if module.Requested
            return
        module.Requested := true
        for dependency in module.Dependencies {
            upstream := this.Modules[Integer(dependency)]
            this.Request(upstream)
            if upstream.Completion.State == 2 {
                this.Fail(module, upstream.Completion.Value, upstream.Failure)
                return
            }
            if !upstream.Completion.State {
                module.Remaining += 1
                upstream.Importers.Push(module)
            }
        }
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
            if module.Completion.State
                continue
            if module.Remaining
                waiting.Push(module)
            else
                this.Start(module)
        }
        this.Order := waiting
    }

    Complete(module) {
        module.Completion.Resolve(ts_runtime_undefined())
        for importer in module.Importers
            importer.Remaining -= 1
        module.Importers := []
    }

    Fail(module, failure, origin) {
        if module.Completion.State
            return
        module.Failure := origin
        module.Completion.Reject(failure)
        for importer in module.Importers
            this.Fail(importer, failure, origin)
        module.Importers := []
    }

    Import(index, getNamespace) {
        module := this.Modules[Integer(index)]
        promise := ts_runtime_Promise()
        ts_runtime_asyncQueue(load)
        return promise

        load() {
            this.Request(module)
            module.Completion.Subscribe(deliver)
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
    if entry.Completion.State == 2
        reportFailure(2, entry.Completion.Value)
    else if !entry.Completion.State
        entry.Completion.Subscribe(reportFailure)

    reportFailure(state, failure) {
        if state != 2
            return
        if failure is Error
            detail := failure.Message " (AHK line " failure.Line ")"
        else
            detail := ts_runtime_toString(failure)
        FileAppend("Module evaluation failed in " entry.Failure.Path ": " detail Chr(10), "**", "UTF-8-RAW")
        ExitApp(1)
    }
}

ts_runtime_importModule(index, getNamespace) => ts_runtime_moduleSystem().Import(index, getNamespace)`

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
