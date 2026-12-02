# 049 · Top-level await and module initialization

- A module can await in its body and in a default export initializer. Top-level for-await and await using follow the same rules as they do in an async function.
- Static dependencies initialize once. An importing module waits for the evaluation of its dependencies. Independent dependencies can continue while another dependency is suspended. Synchronous prefixes start in import order.
- Named and default imports hold the same live bindings before and after suspension. A rejection stops the dependent modules from running, writes a diagnostic to standard error, and exits the generated script with status 1.
- The dependency graph for this milestone is acyclic. Runtime import cycles retain their source diagnostic.

| ID | Expected behavior |
| --- | --- |
| TLA1 | A Windows fixture compares independent modules, a shared dependency, live exported bindings, and a suspended default export with Node.js. |
| TLA2 | A Windows fixture checks the failed dependency, the missing importer side effect, and the nonzero exit status. |

[ECMAScript module evaluation](https://tc39.es/ecma262/2026/multipage/ecmascript-language-scripts-and-modules.html#sec-moduleevaluation)
