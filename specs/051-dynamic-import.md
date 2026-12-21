# 051 · Dynamic module import

- A dynamic import with a literal TypeScript specifier uses the same resolution rules as a static import, including project aliases and [installed source packages](090-source-packages.md). The CLI and offline preview bundle the reachable module and its dependencies.
- Calling `import()` schedules evaluation if needed and returns a promise for the module namespace. Static and dynamic imports share module identity, live exports and the result of initialization.
- Concurrent or later imports reuse the original evaluation. A failure rejects the import promise with the original reason, including on later imports.
- The generated script resolves dynamic imports from the compiled module graph. [062 Computed dynamic imports](062-computed-import.md) defines finite computed specifiers, [075 Project-based dynamic imports](075-project-dynamic-imports.md) defines unrestricted strings, and [074 JSON module import attributes](074-json-import-attributes.md) defines import attributes.

| ID | Expected behavior |
| --- | --- |
| DI1 | A Windows fixture compares lazy evaluation, concurrent imports, namespace identity, and live bindings with Node.js. |
| DI2 | The same fixture compares a failed asynchronous module and repeated rejection without reevaluation. |
| DI3 | The importer evaluates both arguments before coercing the specifier, and coercion failures reject the promise. A missing dynamic target also rejects the promise. |
| DI4 | An unhandled entry module failure exits with a module evaluation diagnostic. Error messages use the runtime Error property model, including values thrown by user-defined Error subclasses. |
| DI5 | Missing, cyclic or ambiguous named exports reject a dynamic import with `SyntaxError` during module linking. Modules in the graph produce no evaluation side effects before the link failure. A static entry graph reports an invalid link at the requesting TypeScript source span. |
| DI6 | Two star exports of the same namespace binding resolve to the same module namespace, whether each path uses a namespace re-export or an import followed by a local export. |

[ECMAScript import calls](https://tc39.es/ecma262/2026/multipage/ecmascript-language-expressions.html#sec-import-calls)

Static imports requested via import() in direct literal eval resolve relative to
the enclosing source. The conformance host loads the original source as a separate
module when a script imports itself, sharing that module across subsequent imports.
