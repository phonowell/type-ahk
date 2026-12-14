# 141 · Global object

| ID | Expected behavior |
| --- | --- |
| GO1 | `globalThis` exposes one object for the compiled script. Its own `globalThis` property points back to the same object. |
| GO2 | Runtime-provided constructors, namespace objects and numeric global functions are exposed under their ECMAScript names and retain their identities. The numeric constants and `undefined` use immutable descriptors. |
| GO3 | Reflective reads and writes on the global object use ordinary object property rules. A lexical binding named `globalThis` resolves through the usual lexical scope. |
