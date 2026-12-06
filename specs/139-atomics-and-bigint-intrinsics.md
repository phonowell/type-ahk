# 139 · Atomics and BigInt intrinsics

| ID | Expected behavior |
| --- | --- |
| NB1 | Atomics is a shared object. Its integer and wait operations remain callable after extraction, and their names, lengths and descriptors are observable. `isLockFree` coerces its argument and reports support for size four. |
| NB2 | BigInt is a callable, non-constructible value. Its prototype methods verify the receiver, and `toString` accepts radices from 2 to 36. The method's `length` is zero with a non-writable, non-enumerable, configurable descriptor. |
| NB3 | `BigInt.asIntN`, `BigInt.asUintN` and the corresponding descriptors are available through the shared intrinsic, including aliases. |

[Atomics](https://tc39.es/ecma262/2024/multipage/structured-data.html#sec-atomics-object) · [BigInt](https://tc39.es/ecma262/2024/multipage/numbers-and-dates.html#sec-bigint-objects)
