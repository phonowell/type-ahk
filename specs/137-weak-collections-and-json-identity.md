# 137 · Weak collections and JSON identity

| ID | Expected behavior |
| --- | --- |
| WJ1 | WeakMap and WeakSet preserve key identity, accept objects and unregistered symbols, reject invalid insertion keys, and return the standard missing-key result for lookups and deletions. |
| WJ2 | Weak collection constructors consume their initial iterables, close them when insertion throws, and require construction. Their prototype methods enforce the receiver brand. |
| WJ3 | JSON is a shared object. Its `parse` and `stringify` methods can be read, bound, reflected and invoked independently of the receiver. Its standard properties have the specified metadata. |
| WJ4 | WeakRef accepts objects and unregistered symbols. Construction and successful dereferences keep their target alive until the current compiled job finishes. The Windows fixture verifies a later dereference after the last strong reference is released. |
| WJ5 | FinalizationRegistry validates callbacks, target and token types, and target/held-value identity. Unregister removes all cells associated with the supplied token. Cleanup callbacks run as jobs after the target is released. |

Weak entries are stored on the key, so the collection itself does not keep keys alive. If a weak collection is dropped before a live key, the key can retain its associated value until the key is released. WeakRef and FinalizationRegistry use AutoHotkey reference counting for ordinary runtime objects. Reference cycles and host objects with their own destruction hooks can retain targets indefinitely.

[WeakMap](https://tc39.es/ecma262/2024/multipage/keyed-collections.html#sec-weakmap-objects) · [WeakSet](https://tc39.es/ecma262/2024/multipage/keyed-collections.html#sec-weakset-objects) · [JSON](https://tc39.es/ecma262/2024/multipage/structured-data.html#sec-json-object)
