# 104 · Ordinary record integrity and reflection

| ID | Expected behavior |
| --- | --- |
| RI1 | `Object.preventExtensions`, `seal` and `freeze` preserve record identity, prevent new properties and prevent changes to the prototype. Sealed properties cannot be deleted. Frozen data properties cannot be written. Existing accessors remain callable. |
| RI2 | `Object.isExtensible`, `isSealed` and `isFrozen` report the record state and property attributes. Primitive arguments follow ECMAScript integrity semantics. |
| RI3 | `Reflect` supports ordinary record reads and writes with an explicit receiver, property enumeration, descriptors, deletion, extensibility and prototype operations. Failed mutations return false. Invalid input and exceptions from user accessors still throw. |
| RI4 | `Reflect.apply` calls functions with an explicit receiver and arguments from an array-like object. |
| RI5 | Strict `delete` on a dynamically typed record retains the ordinary record property rules. Absent and inherited properties return true. A configurable own property is removed, and a nonconfigurable own property throws `TypeError`. |
| RI6 | Property descriptor conversion uses inherited properties on ordinary objects, functions, and boxed primitives. Descriptor result objects enumerate their data or accessor fields before `enumerable` and `configurable`. Reflective getters and setters use the supplied receiver when the target inherits an accessor from a built-in prototype. |
| RI7 | Array length updates run both required numeric conversions before re-reading the current length descriptor. If the conversion makes the length nonwritable, a rejected shrink preserves the elements and the new descriptor. |

The record integrity guarantees apply to ordinary records. Proxy and module namespace operations are covered by their own specs.
