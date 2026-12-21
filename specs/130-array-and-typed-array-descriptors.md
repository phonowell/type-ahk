# 130 · Array and typed array property descriptors

| ID | Expected behavior |
| --- | --- |
| AD1 | Array index descriptors participate in indexed reads, writes, deletion, enumeration and array methods. Accessors receive the array as their receiver. Named and symbol descriptors can coexist with indices. |
| AD2 | A non-writable length rejects length assignment and new indices beyond the end. Shrinking an array deletes configurable entries in the removed range. A non-configurable index stops the shrink at that index and preserves lower entries. |
| AD3 | Array integrity operations account for length, indices and named properties. Reflect operations return the corresponding success boolean and Object operations raise TypeError on rejected changes. |
| AD4 | Typed array element descriptors apply only to valid canonical numeric indices. Attempting to change unsupported attributes, define an accessor or create an out-of-bounds element is rejected. |
| AD5 | Descriptor attributes may come from any object. DefineProperties reads own enumerable descriptor entries before applying changes. |
| AD6 | Array for-of reads each index as it is visited, including across suspension. It calls own and inherited getters with the original array as receiver, observes descriptors installed during iteration, and propagates getter errors. |
| AD7 | Typed arrays, buffers and DataView accept ordinary named and symbol descriptors. Typed array canonical numeric keys keep their indexed descriptor rules. |
| AD8 | Boxed primitives, native-backed built-ins and function objects accept named own descriptors and integrity operations. A boxed String's length and indexed code units keep their existing immutable descriptors. |

Native array scans skip generation of a dynamic member name for each numeric hole. They still consult the live array prototype.

[ECMAScript 2024 ordinary and exotic objects](https://tc39.es/ecma262/2024/multipage/ordinary-and-exotic-objects-behaviours.html)

Enumerating a typed array or String subclass prototype without instance storage does not synthesize indexed keys.
