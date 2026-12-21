# 141 · Global object

| ID | Expected behavior |
| --- | --- |
| GO1 | `globalThis` exposes one object for the compiled script. Its own `globalThis` property points back to the same object. |
| GO2 | Runtime-provided constructors, namespace objects and numeric global functions are exposed under their ECMAScript names and retain their identities. The numeric constants and `undefined` use immutable descriptors. |
| GO3 | Reflective reads and writes on the global object use ordinary object property rules. A lexical binding named `globalThis` resolves through the usual lexical scope. |
| GO4 | The compiler's script source mode binds top-level `this` and arrows that capture it to the global object. Before execution it installs top-level functions and hoisted `var` bindings as writable, enumerable, nonconfigurable own properties. Identifier access and global-object reflection observe the same values. Top-level lexical declarations retain their lexical bindings. |
| GO5 | A free identifier in a script resolves through the global object. `typeof` of an absent global returns `"undefined"`. Strict writes to absent names throw `ReferenceError`. The Windows script fixture verifies declaration order, reflective mutations, lexical bindings, and strict writes. |
| GO6 | Script assignment to a standard global goes through the global object's descriptors. Reassignment updates subsequent identifier reads. Strict writes to immutable numeric globals throw TypeError. |

A script var inferred as boolean still uses runtime truth conversion because it can hold undefined before its initializer runs or be replaced through the global object.

GO7. A var declaration with the name of a simple catch parameter still hoists to the surrounding variable scope. The initializer and loop assignments update the catch parameter until the catch exits.

When a script variable first holds a record and later holds an array, member reads follow the current value, including length.

GO8. Script reads of builtin bindings observe assignments through aliases of the global object.
