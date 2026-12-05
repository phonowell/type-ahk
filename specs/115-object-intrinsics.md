# 115 · Object constructor and static method identity

| ID | Expected behavior |
| --- | --- |
| OI1 | Capturing `Object` yields a stable callable and constructible value. Calls and construction through an alias retain the existing conversion behavior. `Object.prototype.constructor` points back to `Object`, and `Object.prototype` is the prototype of ordinary objects. |
| OI2 | The ECMAScript 2024 static methods on `Object` are stable callable values with their standard names, lengths, and writable, configurable, nonenumerable properties. |
| OI3 | Dot calls, bracket calls, and calls through an alias read the same properties. A replacement during argument evaluation takes effect on later calls. Missing arguments reach the underlying operation as `undefined`, and variadic operations retain extra arguments. |

The static methods use the existing object, property descriptor and prototype implementations. Additional reflection on built-in and exotic objects is tracked in the runtime coverage inventory.

[ECMAScript 2024 Object constructor](https://262.ecma-international.org/15.0/#sec-properties-of-the-object-constructor)
