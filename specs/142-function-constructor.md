# 142 · Function constructor

| ID | Expected behavior |
| --- | --- |
| FC1 | The standard Function constructor and its prototype expose stable identity and the standard name, length and constructor properties. |
| FC2 | Calls and construction with literal source strings compile the parameter list and body in the global environment. The new function has its own identity, source text, arity and prototype. |
| FC3 | Invalid literal source throws SyntaxError at the constructor call. Sloppy generated functions use the global object when called without a receiver. Strict generated functions preserve their receiver. |
| FC4 | Async, generator and async generator functions expose their corresponding function prototypes and constructors. Empty construction through those intrinsics produces a callable of the corresponding kind and rejects construction of that callable. |

The compiler accepts function source supplied as string literals. The runtime accepts an empty body through an indirect call and reports a TypeError for nonempty source supplied at runtime.
