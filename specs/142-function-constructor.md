# 142 · Function constructor

| ID | Expected behavior |
| --- | --- |
| FC1 | The standard Function constructor and its prototype expose stable identity and the standard name, length and constructor properties. |
| FC2 | Calls and construction with literal source strings compile the parameter list and body in the global environment. The new function has its own identity, source text, arity and prototype. |
| FC3 | Invalid literal source throws SyntaxError at the constructor call. Sloppy generated functions use the global object when called without a receiver. Strict generated functions preserve their receiver. |
| FC4 | Async, generator and async generator functions expose their corresponding function prototypes and constructors. Empty construction through those intrinsics produces a callable of the corresponding kind and rejects construction of that callable. |
| FC5 | Generator declarations and expressions, async generator declarations and expressions, and empty dynamic generators have a distinct writable, nonenumerable, nonconfigurable `prototype` property. A generator call reads the current property after parameter initialization. A primitive property value selects the shared generator prototype. |
| FC6 | The compiler can prepare multiple function bodies when it discovers possible source strings in conditional branches, string concatenations, template expressions or arguments passed to a source function. Runtime evaluation and coercion of constructor arguments happen once, and the actual strings select the compiled body. |

The compiler accepts literal source and source alternatives it can discover while compiling. The runtime accepts an empty body through an indirect call and reports a TypeError for nonempty source without a compiled body.

FC7. Static source discovery includes primitive literals, variable initializers, boxed literals and simple object coercion methods. Candidate selection compares the actual strings after evaluating each argument once. A mutated value cannot select a stale compiled body. Arbitrary runtime source remains deferred.
