#include <quickjs.h>
#include <string.h>

#ifdef _WIN32
#define EXPORT __declspec(dllexport)
#else
#define EXPORT __attribute__((visibility("default")))
#endif

static JSRuntime *runtime;
static JSContext *context;
static JSValue invoke;
static const char *response;

EXPORT void type_ahk_js_dispose(void) {
    if (context) {
        if (response) JS_FreeCString(context, response);
        response = NULL;
        JS_FreeValue(context, invoke);
        JS_FreeContext(context);
        context = NULL;
    }
    if (runtime) {
        JS_FreeRuntime(runtime);
        runtime = NULL;
    }
}

EXPORT const char *type_ahk_js_initialize(const char *source) {
    if (context) return "The JavaScript module cache is already initialized";
    runtime = JS_NewRuntime();
    if (!runtime) return "Could not allocate the JavaScript runtime";
    context = JS_NewContext(runtime);
    if (!context) {
        type_ahk_js_dispose();
        return "Could not allocate the JavaScript context";
    }

    invoke = JS_UNDEFINED;
    JSValue result = JS_Eval(context, source, strlen(source), "type-ahk-packages.js", JS_EVAL_TYPE_GLOBAL);
    if (JS_IsException(result)) {
        JSValue error = JS_GetException(context);
        response = JS_ToCString(context, error);
        JS_FreeValue(context, error);
        return response ? response : "Could not initialize the JavaScript package";
    }
    JS_FreeValue(context, result);

    JSValue global = JS_GetGlobalObject(context);
    invoke = JS_GetPropertyStr(context, global, "typeAhkInvoke");
    JS_FreeValue(context, global);
    if (!JS_IsFunction(context, invoke)) return "The JavaScript bridge entry point is missing";
    return "";
}

EXPORT const char *type_ahk_js_invoke(const char *name, const char *payload) {
    if (!context || !JS_IsFunction(context, invoke)) return "";
    if (response) JS_FreeCString(context, response);
    response = NULL;
    JSValue arguments[] = {JS_NewString(context, name), JS_NewString(context, payload)};
    if (!JS_IsException(arguments[0]) && !JS_IsException(arguments[1])) {
        JSValue result = JS_Call(context, invoke, JS_UNDEFINED, 2, arguments);
        if (!JS_IsException(result)) response = JS_ToCString(context, result);
        JS_FreeValue(context, result);
    }
    JS_FreeValue(context, arguments[0]);
    JS_FreeValue(context, arguments[1]);
    if (!response) {
        JSValue error = JS_GetException(context);
        JS_FreeValue(context, error);
    }
    return response ? response : "";
}
