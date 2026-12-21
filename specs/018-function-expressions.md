# 018 · Arrow function values

TypeScript arrow functions can be assigned, returned and passed anywhere the compiler accepts a callable value. This includes parameters declared in handwritten AHK libraries.

- An arrow can have an expression body or block body and the compiler checks its parameters and return type. The generated function object captures the original lexical bindings.
- Evaluating the same arrow more than once creates a fresh function object. Existing closure rules apply, including the restriction on capturing loop-local bindings.
- Async functions, implicit `undefined` values, `this` and generator functions are outside this milestone.

| ID | Expected behavior |
| --- | --- |
| K1 | Two returned arrows preserve independent state, including when a handwritten library calls them in a different order. |
| K2 | A typed native callback accepts an inline arrow with arguments and propagates its result. A bad callback argument produces a TypeScript diagnostic. |
| K3 | Direct self calls in tail position in ordinary named function expressions without a receiver or new.target run without consuming a native stack frame per iteration. Each iteration has fresh locals. Calls protected by a catch and non-tail calls preserve ordinary stack semantics. |
| K4 | Writes to immutable lexical and import bindings throw TypeError after evaluation of the right side. A closure writing a not-yet-initialized lexical binding throws ReferenceError. A later call sees initialized state. |

Tail recursion also covers ordinary named declarations and indirect self calls through a tag or a returned function. Check identity at runtime after evaluating the target and arguments. A different callable executes normally.

Named function expressions retain a fresh identity per evaluation and expose that same identity through their inner name. Generator methods own a prototype inheriting from the generator prototype. Assigning the implicit arguments binding in a sloppy function updates its local binding. Catch pattern names remain local across suspended initializers. Evaluate call expression tags through normal callable checks.

A function-scoped var initializer sharing a function declaration name writes to the same hoisted binding.
