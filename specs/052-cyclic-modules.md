# 052 · Cyclic module evaluation

- Static import and re-export cycles share live module bindings. Function declarations and hoisted var bindings are available before evaluation. Reading an uninitialized exported let or const reports a runtime error.
- Evaluation follows depth-first import order and executes every module at most once. Modules outside a cycle wait until the cycle completes. This also applies to cycles containing top-level await.
- An evaluation failure rejects imports of the whole cycle. Dynamic imports reuse the same cycle result and namespace identity.

| ID | Expected behavior |
| --- | --- |
| CY1 | A Windows fixture compares a static cycle with function hoisting, live updates and re-exports against Node.js. |
| CY2 | The same fixture compares a cycle with top-level await and repeated dynamic imports. |
| CY3 | Accessing a lexical export before its initializer fails at runtime. Dynamic imports of different members of a failed cycle reject. |

[ECMAScript cyclic module records](https://tc39.es/ecma262/2026/multipage/ecmascript-language-scripts-and-modules.html#sec-cyclic-module-records)
