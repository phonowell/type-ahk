# 113 · Array constructor identity

| ID | Expected behavior |
| --- | --- |
| AI1 | `Array` is a stable callable and constructible value. A single numeric argument requests a sparse length, an invalid length raises `RangeError`, and other arguments become elements. |
| AI2 | `Array.from`, `Array.of`, and `Array.isArray` are stable callable values with their standard names, lengths, and nonenumerable descriptors. Static calls read the property before evaluating arguments, so aliases, replacements, and captured originals observe the same state. |
| AI3 | `Array.prototype` has the same identity as the prototype reported for an ordinary array. Where this constructor is used, `Array.prototype.constructor` refers to `Array`. An array matches `instanceof` through aliases of the constructor. |
| AI4 | The `Array[Symbol.species]` accessor returns its receiver and reports the standard name, length and descriptor. |
| AI5 | `concat`, `filter`, `flat`, `flatMap`, `map`, `slice` and `splice` select the result constructor through `Symbol.species` on array receivers. Each operation defines own data elements and preserves its specified treatment of absent indices. |
| AI6 | `concat` uses `Symbol.isConcatSpreadable` and preserves absent indices in spreadable values. `flat` and `flatMap` use the array brand to decide whether to flatten an element. |
| AI7 | `Array.from` and `Array.of` construct through a constructible receiver, define own data elements and set the final length. Iterable `Array.from` invokes the iterator after allocating the result and closes it if mapping or defining an element fails. |
| AI8 | Arrays and typed arrays share the same initial prototype `toString` method. It looks up `join` on the receiver and falls back to the object tag when `join` is noncallable. |

Array.from consumes fresh native values iterators returned by wrappers exactly once. An exhausted iterator remains exhausted after the input grows. Partial iterators, custom next methods, mappers, subclass constructors and holes retain observable iteration.
