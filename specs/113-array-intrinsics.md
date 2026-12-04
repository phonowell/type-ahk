# 113 · Array constructor identity

| ID | Expected behavior |
| --- | --- |
| AI1 | `Array` is a stable callable and constructible value. A single numeric argument requests a sparse length, an invalid length raises `RangeError`, and other arguments become elements. |
| AI2 | `Array.from`, `Array.of`, and `Array.isArray` are stable callable values with their standard names, lengths, and nonenumerable descriptors. Static calls read the property before evaluating arguments, so aliases, replacements, and captured originals observe the same state. |
| AI3 | `Array.prototype` has the same identity as the prototype reported for an ordinary array. Where this constructor is used, `Array.prototype.constructor` refers to `Array`. An array matches `instanceof` through aliases of the constructor. |
| AI4 | The `Array[Symbol.species]` accessor returns its receiver and reports the standard name, length and descriptor. |

Generic construction through the receiver of `Array.from` and `Array.of`, use of the species accessor by array operations, instance methods on `Array.prototype`, and the prototype's array index behavior are tracked in the runtime coverage inventory.
