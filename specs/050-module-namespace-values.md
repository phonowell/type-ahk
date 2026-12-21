# 050 · Module namespace values

- A namespace import from a compiled TypeScript module can be passed, stored, returned or read through a computed key. A namespace re-export refers to the same object as a direct namespace import.
- Each module has one namespace object. Its properties expose the current values of its runtime exports. Enumeration follows lexicographic export-name order, and spreading reads a snapshot of the current values.
- The namespace has read-only exports. Writes and deletion of existing exports fail. Type-only exports have no runtime property.
- Namespace values apply to compiled TypeScript modules. The existing direct-call rules govern native imports.

| ID | Expected behavior |
| --- | --- |
| NS1 | A Windows fixture compares passing a namespace, alias identity, computed access, live updates, and enumeration with Node.js. |
| NS2 | The same fixture verifies namespace re-exports, spread snapshots and read-only exports. |
| NS3 | Namespace reflection exposes a null prototype, a nonextensible object, live nonconfigurable export descriptors, and a nonenumerable `Symbol.toStringTag` of `Module`. Assigning and deleting exports fails. A descriptor may still repeat the currently exposed value and attributes. |

[ECMAScript module namespace objects](https://tc39.es/ecma262/2026/multipage/ordinary-and-exotic-objects-behaviours.html#sec-module-namespace-exotic-objects)

NS4. A reassigned top-level function in JavaScript has a mutable binding separate from its implementation. Initialize the binding before evaluating the module body. Namespace reads, including named default functions, observe subsequent assignments.

NS5. Discover namespace re-exports and nested dynamic imports from the parsed source. Under a JavaScript source goal, imported source is parsed as a module. A syntax failure in a static dependency rejects linking before evaluation. A dynamically loaded invalid module rejects the import promise.

NS5. Top-level classes with forward references or reassignment use runtime bindings. Reads before evaluation, including through a self-import, throw ReferenceError. Later assignments from closures update the module binding.

Namespace descriptor enumeration checks initialization of each binding. Reading an uninitialized export through its descriptor throws ReferenceError. Direct assignments to namespace imports throw TypeError even for mutable exports.

A missing namespace property evaluates to undefined, even if there is a local variable with that name.

Use the same star-export resolution for namespace keys and import validation. Exclude ambiguous keys. A cyclic re-export may still lead to a unique concrete declaration. A super assignment with a module namespace receiver must check the receiver descriptor, including an export's initialization state.
