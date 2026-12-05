# 137 · Weak collections and JSON identity

| ID | Expected behavior |
| --- | --- |
| WJ1 | WeakMap and WeakSet preserve key identity, accept objects and unregistered symbols, reject invalid insertion keys, and return the standard missing-key result for lookups and deletions. |
| WJ2 | Weak collection constructors consume their initial iterables, close them when insertion throws, and require construction. Their prototype methods enforce the receiver brand. |
| WJ3 | JSON is a shared object. Its `parse` and `stringify` methods can be read, bound, reflected and invoked independently of the receiver. Its standard properties have the specified metadata. |

Weak entries are stored on the key, so the collection itself does not keep keys alive. The runtime does not provide WeakRef, FinalizationRegistry or ephemeron collection. If a weak collection is dropped before a live key, the key can retain its associated value until the key is released.

[WeakMap](https://tc39.es/ecma262/2024/multipage/keyed-collections.html#sec-weakmap-objects) · [WeakSet](https://tc39.es/ecma262/2024/multipage/keyed-collections.html#sec-weakset-objects) · [JSON](https://tc39.es/ecma262/2024/multipage/structured-data.html#sec-json-object)
