# 134 · Regular expression prototype methods

| ID | Expected behavior |
| --- | --- |
| RP1 | Compiled regular expressions expose the same `exec`, `test`, and `toString` functions through typed and dynamic reads. The prototype exposes those methods and the source and flag accessors as non-enumerable properties. |
| RP2 | `exec` requires a regular expression receiver and converts its input to a string. `test` calls the receiver's callable `exec` and accepts only an object or null result. |
| RP3 | `flags` and `toString` consult the receiver's properties. Stateful matching converts `lastIndex` to a nonnegative length and updates it through the same storage exposed by typed and dynamic reads. |
| RP4 | RegExp instances support string and symbol own properties with ordinary descriptor attributes and getter/setter receivers. Enumeration and integrity operations observe those own properties. |
| RP5 | The own `lastIndex` property is nonconfigurable and initially writable. Making it read-only affects script assignments, `Reflect.set` and matching operations. Even a non-stateful match coerces its value before matching. |
| RP6 | Property reads on a RegExp subclass observe instance fields and subclass prototype members before the intrinsic prototype. `Reflect.get` uses its explicit receiver for accessors and preserves field values and method identity. |

[ECMAScript 2024 RegExp prototype](https://tc39.es/ecma262/2024/multipage/text-processing.html#sec-properties-of-the-regexp-prototype-object)
