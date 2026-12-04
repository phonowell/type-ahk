ts_runtime_openWebView(index, options := unset) {
    ready := ts_runtime_Promise()
    try {
        window := ts_runtime_WebViewWindow(Integer(index), ready, options?)
        window.Start()
    } catch Any as failure {
        if IsSet(window)
            window.Fail(failure)
        else
            ready.Reject(failure)
    }
    return ready
}

class ts_runtime_WebViewWindow {
    __New(index, ready, options := unset) {
        this.Ready := ready
        this.Pending := Map()
        this.Events := []
        this.Request := 0
        this.Library := 0
        this.Core := 0
        this.Controller := 0
        this.Directory := ""
        this.Closed := false
        this.Shown := false
        this.StartupTimer := ObjBindMethod(this, "StartupExpired")
        this.Options := IsSet(options) && options is Map ? options : Map()
        this.Actions := this.Options.Get("actions", Map())
        this.InitiallyHidden := this.Options.Get("hidden", false)
        this.Window := Gui("+Resize", this.Options.Get("title", "WebView"))
        closeAction := this.Options.Get("hideOnClose", false) ? "Hide" : "Close"
        this.Window.OnEvent("Close", (*) => (SetTimer(ObjBindMethod(this, closeAction), -1), true))
        this.Window.OnEvent("Size", ObjBindMethod(this, "Resize"))
        this.Window.Show("Hide w" . Integer(this.Options.Get("width", 800)) . " h" . Integer(this.Options.Get("height", 600)))
        this.Entry := ts_runtime_webViewEntries()[index]
    }

    Hwnd => this.Window.Hwnd

    Start() {
        if A_PtrSize != 8
            throw Error("WebView2 requires the x64 build of AutoHotkey.")
        guid := Buffer(16)
        text := Buffer(78)
        DllCall("ole32\CoCreateGuid", "ptr", guid, "HRESULT")
        DllCall("ole32\StringFromGUID2", "ptr", guid, "ptr", text, "int", 39, "int")
        this.Directory := A_Temp . "\type-ahk-webview-" . SubStr(StrGet(text), 2, 36)
        root := this.Directory . "\ui"
        DirCreate(root)
        ts_runtime_webViewWrite(this.Directory . "\WebView2Loader.dll", ts_runtime_webViewLoader())
        for resource in ts_runtime_webViewFolders()[this.Entry[1]]
            ts_runtime_webViewWrite(root . "\" . StrReplace(resource[1], "/", "\"), resource[2])
        this.Library := DllCall("LoadLibraryW", "wstr", this.Directory . "\WebView2Loader.dll", "ptr")
        if !this.Library
            throw Error("Could not load WebView2Loader.dll.")
        initialize := DllCall("GetProcAddress", "ptr", this.Library, "astr", "CreateCoreWebView2EnvironmentWithOptions", "ptr")
        if !initialize
            throw Error("WebView2Loader.dll does not expose its initialization function.")
        SetTimer(this.StartupTimer, -20000)
        completion := ts_runtime_WebViewHandler(ObjBindMethod(this, "EnvironmentReady"))
        try DllCall(initialize, "ptr", 0, "wstr", this.Directory . "\profile", "ptr", 0, "ptr", completion, "HRESULT")
        catch OSError as failure
            throw Error("Could not initialize WebView2. Install the Microsoft Edge WebView2 Runtime.", -1, failure.Message)
    }

    EnvironmentReady(status, environment) {
        if this.Closed
            return
        try {
            this.CheckInitialization(status, environment)
            completion := ts_runtime_WebViewHandler(ObjBindMethod(this, "ControllerReady"))
            ComCall(3, environment, "ptr", this.Hwnd, "ptr", completion)
        } catch Any as failure {
            this.QueueFailure(failure)
        }
    }

    ControllerReady(status, controller) {
        if this.Closed
            return
        try {
            this.CheckInitialization(status, controller)
            ObjAddRef(controller)
            this.Controller := controller
            ComCall(25, controller, "ptr*", &core := 0)
            this.Core := core
            ComCall(3, core, "ptr*", &settings := 0)
            try {
                ComCall(16, settings, "int", false) ; AreHostObjectsAllowed
                ComCall(6, settings, "int", true) ; IsWebMessageEnabled
            } finally ObjRelease(settings)
            core3 := ComObjQuery(core, "{A0D6DF20-3B92-416D-AA0C-437A9C727857}")
            ComCall(71, core3, "wstr", "type-ahk.local", "wstr", this.Directory . "\ui", "int", 0)
            this.Listen(7, 8, ObjBindMethod(this, "NavigationStarting"))
            this.Listen(15, 16, ObjBindMethod(this, "NavigationCompleted"))
            this.Listen(34, 35, ObjBindMethod(this, "MessageReceived"))
            this.Listen(44, 45, (sender, args) => ComCall(6, args, "int", true))
            this.Resize()
            ComCall(5, core, "wstr", "https://type-ahk.local/" . ts_runtime_webViewEscape(this.Entry[2]))
        } catch Any as failure {
            this.QueueFailure(failure)
        }
    }

    CheckInitialization(status, pointer) {
        if status & 0x80000000 || !pointer
            throw Error("Could not initialize WebView2. Check the Microsoft Edge WebView2 Runtime.", -1, Format("0x{:08X}", status & 0xffffffff))
    }

    Listen(add, remove, callback) {
        handler := ts_runtime_WebViewHandler(callback)
        ComCall(add, this.Core, "ptr", handler, "int64*", &token := 0)
        this.Events.Push([remove, token])
    }

    NavigationStarting(sender, args) {
        if !ts_runtime_webViewLocal(ts_runtime_webViewString(args, 3))
            ComCall(8, args, "int", true)
    }

    NavigationCompleted(sender, args) {
        ComCall(3, args, "int*", &success := 0)
        if this.Ready.State
            return
        if success
            SetTimer(ObjBindMethod(this, "FinishOpening"), -1)
        else
            this.QueueFailure(Error("Could not load the packaged WebView page."))
    }

    FinishOpening() {
        if this.Closed
            return
        SetTimer(this.StartupTimer, 0)
        try {
            if !this.InitiallyHidden
                this.Show()
            this.Ready.Resolve(this)
        } catch Any as failure {
            this.Fail(failure)
        }
    }

    StartupExpired() => this.Fail(Error("WebView2 did not finish opening the page."))

    QueueFailure(failure) => SetTimer(ObjBindMethod(this, "Fail", failure), -1)

    Fail(failure) {
        this.Ready.Reject(failure)
        this.Close()
    }

    Show() {
        this.Window.Show()
        this.Shown := true
        this.Resize()
        if this.Controller
            ComCall(12, this.Controller, "int", 0) ; COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC
        return ts_runtime_undefined()
    }

    Hide() {
        this.Window.Hide()
        this.Shown := false
        this.Resize()
        return ts_runtime_undefined()
    }

    Minimize() {
        this.Shown := true
        this.Window.Minimize()
        return ts_runtime_undefined()
    }

    Maximize() {
        this.Shown := true
        this.Window.Maximize()
        return ts_runtime_undefined()
    }

    Restore() {
        this.Shown := true
        this.Window.Restore()
        return ts_runtime_undefined()
    }

    SetSize(width, height) {
        showOptions := "w" . Integer(width) . " h" . Integer(height)
        this.Window.Show(this.Shown ? showOptions : "Hide " . showOptions)
        this.Resize()
        return ts_runtime_undefined()
    }

    Resize(window := unset, state := 0, *) {
        if !this.Controller || this.Closed
            return
        visible := this.Shown && state != -1
        if visible {
            bounds := Buffer(16)
            DllCall("GetClientRect", "ptr", this.Hwnd, "ptr", bounds, "int")
            ComCall(6, this.Controller, "ptr", bounds)
        }
        ComCall(4, this.Controller, "int", visible)
    }

    Call(method, args*) {
        reply := ts_runtime_Promise()
        if this.Closed {
            reply.Reject(Error("The WebView window is closed."))
            return reply
        }
        id := String(++this.Request)
        timeout := ObjBindMethod(this, "Timeout", id)
        this.Pending[id] := [reply, timeout]
        try {
            this.Post(["call", id, method, args])
            SetTimer(timeout, -15000)
        } catch Any as failure {
            this.Pending.Delete(id)
            reply.Reject(failure)
        }
        return reply
    }

    Timeout(id) {
        if this.Pending.Has(id)
            this.Pending.Delete(id)[1].Reject(Error("WebView page did not reply."))
    }

    Post(message) {
        if !this.Closed
            ComCall(33, this.Core, "wstr", ts_runtime_encodeJavaScript(message))
    }

    MessageReceived(sender, args) {
        if !ts_runtime_webViewLocal(ts_runtime_webViewString(args, 3))
            return
        try {
            message := ts_runtime_webViewString(args, 5)
            SetTimer(ObjBindMethod(this, "DispatchMessage", message), -1)
        }
    }

    DispatchMessage(message) {
        if this.Closed
            return
        position := 1
        try fields := ts_runtime_decodeJavaScript(message, &position)
        catch
            return
        if !(fields is Array) || fields.Length < 3
            return
        id := fields[2]
        if Type(id) != "String"
            return
        switch fields[1] {
        case "ok", "error":
            if !this.Pending.Has(id)
                return
            request := this.Pending.Delete(id)
            SetTimer(request[2], 0)
            if fields[1] == "ok"
                request[1].Resolve(fields[3])
            else
                request[1].Reject(Error(fields[3]))
        case "call":
            try {
                if fields.Length != 4 || Type(fields[3]) != "String" || !(fields[4] is Array) || !this.Actions.Has(fields[3])
                    throw Error("Unknown WebView host action.")
                result := ts_runtime_callWithReceiver(this.Actions[fields[3]], this.Actions, fields[4]*)
                ts_runtime_promiseResolve(result).Subscribe(ObjBindMethod(this, "Reply", id))
            } catch Any as failure {
                this.Reply(id, 2, failure)
            }
        }
    }

    Reply(id, state, value) {
        if state == 1 {
            try {
                this.Post(["ok", id, value])
                return
            } catch Any as failure {
                value := failure
            }
        }
        try this.Post(["error", id, value is Error ? value.Message : "WebView host action failed."])
    }

    Close() {
        if this.Closed
            return ts_runtime_undefined()
        this.Closed := true
        SetTimer(this.StartupTimer, 0)
        if !this.Ready.State
            this.Ready.Reject(Error("The WebView window was closed."))
        for id, request in this.Pending {
            SetTimer(request[2], 0)
            request[1].Reject(Error("The WebView window was closed."))
        }
        this.Pending.Clear()
        if this.Core {
            for event in this.Events
                try ComCall(event[1], this.Core, "int64", event[2])
            ObjRelease(this.Core)
            this.Core := 0
        }
        if this.Controller {
            try ComCall(24, this.Controller)
            ObjRelease(this.Controller)
            this.Controller := 0
        }
        this.Window.Destroy()
        if this.Library
            DllCall("FreeLibrary", "ptr", this.Library)
        if this.Directory != ""
            try DirDelete(this.Directory, true)
        return ts_runtime_undefined()
    }
}

; The COM delegate layout holds an AHK object reference for each external AddRef.
class ts_runtime_WebViewHandler extends Buffer {
    __New(callback) {
        static query := CallbackCreate((instance, iid, output) => 0x80004002)
        static addRef := CallbackCreate((instance) => ObjAddRef(NumGet(instance, 8, "ptr")))
        static release := CallbackCreate((instance) => ObjRelease(NumGet(instance, 8, "ptr")))
        static invoke := CallbackCreate(ts_runtime_webViewInvoke, , 3)
        super.__New(48)
        this.Handler := callback
        NumPut("ptr", this.Ptr + 16, "ptr", ObjPtr(this), "ptr", query, "ptr", addRef, "ptr", release, "ptr", invoke, this)
    }
}

ts_runtime_webViewInvoke(instance, first, second) {
    handler := ObjFromPtrAddRef(NumGet(instance, 8, "ptr"))
    try handler.Handler.Call(first, second)
    return 0
}

ts_runtime_webViewString(object, index) {
    ComCall(index, object, "ptr*", &text := 0)
    if !text
        return ""
    try return StrGet(text, "UTF-16")
    finally DllCall("ole32\CoTaskMemFree", "ptr", text)
}

ts_runtime_webViewLocal(url) => InStr(url, "https://type-ahk.local/", true) == 1

ts_runtime_webViewEscape(text) {
    size := StrPut(text, "UTF-8")
    bytes := Buffer(size)
    StrPut(text, bytes, "UTF-8")
    escaped := ""
    Loop size - 1 {
        byte := NumGet(bytes, A_Index - 1, "uchar")
        char := Chr(byte)
        escaped .= RegExMatch(char, "^[a-zA-Z0-9_.~-]$") ? char : Format("%{:02X}", byte)
    }
    return escaped
}

ts_runtime_webViewWrite(path, chunks) {
    SplitPath(path, , &parent)
    DirCreate(parent)
    file := FileOpen(path, "w", "UTF-8-RAW")
    try {
        for encoded in chunks {
            size := StrLen(encoded)
            bytes := Buffer(size)
            if !DllCall("crypt32\CryptStringToBinaryW", "wstr", encoded, "uint", size, "uint", 1,
                "ptr", bytes, "uint*", &size, "ptr", 0, "ptr", 0, "int")
                throw OSError()
            file.RawWrite(bytes, size)
        }
    } finally file.Close()
}
