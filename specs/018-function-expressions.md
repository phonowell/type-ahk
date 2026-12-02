# 018 · Arrow function values

TypeScript arrow functions can be assigned, returned and passed anywhere the compiler accepts a callable value. This includes parameters declared in handwritten AHK libraries.

- An arrow can have an expression body or block body and the compiler checks its parameters and return type. The generated function object captures the original lexical bindings.
- Evaluating the same arrow more than once creates a fresh function object. Existing closure rules apply, including the restriction on capturing loop-local bindings.
- Async functions, implicit `undefined` values, `this` and generator functions are outside this milestone.

| ID | Expected behavior |
| --- | --- |
| K1 | Two returned arrows preserve independent state, including when a handwritten library calls them in a different order. |
| K2 | A typed native callback accepts an inline arrow with arguments and propagates its result. A bad callback argument produces a TypeScript diagnostic. |
