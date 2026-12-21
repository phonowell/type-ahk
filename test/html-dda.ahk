; The Test262 host supplies a callable exotic object with ordinary properties.
class ts_runtime_HTMLDDA extends ts_runtime_RecordMap {
    Call(args*) {
        if !args.Length || (Type(args[1]) == "String" && args[1] == "")
            return ts_runtime_null()
        return ts_runtime_undefined()
    }
}

HtmlDdaHost() {
    static instance := ts_runtime_HTMLDDA()
    return instance
}
