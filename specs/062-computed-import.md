# 062 · Computed dynamic imports

A dynamic import accepts a specifier expression whose TypeScript type is a string literal or a finite union of string literals. The CLI and offline preview resolve those candidates through relative paths, configured path aliases and [installed source packages](090-source-packages.md). They bundle the resolved TypeScript sources and their transitive runtime dependencies.

The specifier expression runs once per import. The selected module evaluates lazily and shares its namespace, live bindings and prior result with other imports of that module. A value without a bundled target rejects the import promise. See [075 Project-based dynamic imports](075-project-dynamic-imports.md) for unrestricted strings and [074 JSON module import attributes](074-json-import-attributes.md) for import options.

TypeScript infers `Promise<any>` for a nonliteral import. Use a typed promise binding or function return type to describe the export shape that callers read.

| ID | Expected behavior |
| --- | --- |
| CI1 | A differential fixture selects among distinct computed targets, includes a transitive computed target, and checks lazy evaluation and namespace identity. |
| CI2 | A missing computed target rejects when requested. A TypeScript error in a resolved computed-only target fails compilation at its source location. |
| CI3 | CLI and offline preview agree. A path alias works in a computed specifier. |
