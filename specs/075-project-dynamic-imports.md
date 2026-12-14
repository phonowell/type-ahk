# 075 · Project-based dynamic imports

`import()` accepts a specifier whose TypeScript type is an unrestricted string. The compiler builds the lookup from local modules selected by the nearest or explicitly selected `tsconfig.json`. TypeScript's `files`, `include`, `exclude` and `extends` rules determine the project files. With no configuration, discovery starts in the entry file's directory and includes its local TypeScript sources. Module discovery runs in the compiler, so the generated AHK keeps working after moving it away from the source files.

Calls use the importing file's relative paths and configured aliases. The lookup accepts specifiers that the compiler's normal local resolution maps to a bundled file, including JavaScript extensions mapped to TypeScript sources. Files found through static dependencies and finite computed imports share the same module identities. Each module initializes on demand. A string without a matching bundled module rejects the promise. JSON modules selected by the project follow [074 JSON module import attributes](074-json-import-attributes.md).

The project lookup supports exact aliases, wildcard substitutions and [fixed targets in wildcard path aliases](081-fixed-path-aliases.md).

| ID | Expected behavior |
| --- | --- |
| PI1 | A Windows differential fixture imports different modules through one runtime string expression and checks lazy initialization and identity. |
| PI2 | CLI and offline preview honor inherited project file selections and path aliases, skip excluded sources, and reject a missing runtime target. |
| PI3 | Compilation without a project config discovers local TypeScript modules from the entry directory. |
| PI4 | Script sources in computed and finite import tables have stable empty namespaces. Global declarations do not become exports. |

[TypeScript project file selection](https://www.typescriptlang.org/tsconfig/#include)
