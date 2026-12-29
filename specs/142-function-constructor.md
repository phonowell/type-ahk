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

Literal string arguments to a constructor obtained from an async or generator function can be compiled in the corresponding grammar goal. Calls check constructor identity at runtime and respect alias reassignment. Runtime-generated source remains deferred.

Function.call with literal parameters and body reads the method before evaluating thisArg exactly once. A replaced call method receives the original receiver and all arguments.

After argument coercion, function constructors reject leading hashbangs in parameter and body strings with SyntaxError, including indirect calls.

For a repeated argument with a counter-based string conversion, precompile bounded candidates from the initial counter. Coerce once per actual argument in order and require exact matches. Parse Annex B HTML comments in literal parameter strings under the script goal.

Empty direct subclasses of Function and special function constructors accept literal arguments. Use the derived prototype and check the original superclass and default constructor at runtime. Reassigned bindings and changed bases follow ordinary construction.

Unresolved names in literal function constructor bodies consult the live global object at invocation, including functions installed after compilation. Parenthesized assignment targets do not confer a function name.

A callback iterating a literal array of records may supply source fragments from their fields. Compile up to 32 candidate argument lists and compare coerced values exactly. Mutating a record must never execute the stale candidate. Unknown runtime strings remain deferred.

FC8. Count distinct source strings when collecting record field candidates. Duplicate fields across records do not consume the 32-candidate budget. Preserve encounter order, stop expanding products at the limit, and keep the exact runtime comparison.

FC9. Apply the same distinct source budget to arguments passed to a source function across call sites. Repeated calls and arguments without known strings do not consume slots. Keep at most 32 distinct candidates in encounter order and verify the actual coerced arguments at runtime.
