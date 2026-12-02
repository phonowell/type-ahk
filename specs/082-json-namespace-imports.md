# 082 · Static JSON namespace imports

`import * as ns from './data.json' with { type: 'json' }` binds a module namespace containing one export named `default`. `export * as ns` exposes that same namespace from another module. TypeScript checks properties of `ns.default` against the JSON value's inferred shape and diagnoses references to missing namespace members.

Static and dynamic namespace imports share identity. Their `default` value is also shared with default imports and default re-exports of the same JSON file. The prototype and mutation rules for module namespaces apply to JSON namespaces. JSON source diagnostics report the original file and source position.

| ID | Expected behavior |
| --- | --- |
| JN1 | Static namespace imports, namespace re-exports, default imports and dynamic imports share the expected identities on Windows. |
| JN2 | CLI and offline preview agree on namespace types, source diagnostics and generated AHK. |

[Node.js JSON modules](https://nodejs.org/docs/latest-v22.x/api/esm.html#json-modules)
