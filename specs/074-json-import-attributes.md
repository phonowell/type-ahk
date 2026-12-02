# 074 · JSON module import attributes

The CLI and offline preview resolve local JSON modules through the same relative paths and project aliases as TypeScript modules. A JSON module requires `with { type: 'json' }` on a static import or re-export, or an equivalent `with` entry in a dynamic import's options. TypeScript checks the shape of the default export from the JSON source. The compiler bundles the parsed data in the generated AHK.

A JSON module exports one default value. Static imports, re-exports and successful dynamic imports of the same file share that value and the same module identity. Dynamic imports evaluate the specifier and options once in source order. Missing or unsupported dynamic attributes reject the promise. Unsupported static attributes and invalid JSON produce source diagnostics.

Default imports bind the JSON value. Static and dynamic namespace imports expose that value through the namespace's `default` property. See [082 Static JSON namespace imports](082-json-namespace-imports.md). Dynamic attributes use a record for the `with` value, with string keys and values.

| ID | Expected behavior |
| --- | --- |
| JA1 | A Windows differential fixture imports and re-exports nested JSON data and observes the same object through static and dynamic imports. |
| JA2 | The fixture checks dynamic option evaluation order and rejects an import with missing or unsupported attributes. |
| JA3 | The CLI and offline preview compile the same JSON project and report diagnostics on invalid JSON and unsupported static attributes. |

[Node.js JSON modules and import attributes](https://nodejs.org/docs/latest-v22.x/api/esm.html#json-modules)
