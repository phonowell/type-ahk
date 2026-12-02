# 015 · Module composition

TypeScript modules can group declarations behind a public entry. The compiler follows runtime imports and re-exports in source order and initializes each dependency once.

- `export { local as public }`, `export { name as public } from './module'` and `export * from './module'` preserve the original binding. A re-export can expose an existing named native import. Re-export handwritten AHK functions by importing them as names in a TypeScript module first.
- Namespace imports from TypeScript modules and `type-ahk/ahk` allow direct dot references to exported values and functions. The namespace itself has no runtime value. Namespace objects, computed access and namespace re-exports are outside this milestone.
- Type-only import and export declarations and nonempty lists containing only type specifiers are erased. Runtime cycles through re-exports produce the same TypeScript source diagnostic as cycles through imports.

| ID | Expected behavior |
| --- | --- |
| G1 | Two imports reach the same shared runtime module through multiple re-exports. Windows initializes the shared module once and exposes the same mutable binding everywhere. |
| G2 | Namespace dot calls resolve to a generated function or native builtin and type-only dependencies emit no runtime code. |
| G3 | Re-export cycles and use of a namespace as a value produce source diagnostics. |
