# 118 · Own property observation

| ID | Expected behavior |
| --- | --- |
| PO1 | `Object.hasOwn`, `Object.getOwnPropertyDescriptor`, `Object.getOwnPropertyDescriptors` and `propertyIsEnumerable` agree on present own properties, including sparse array elements, string indices, typed array elements and `RegExp.lastIndex`. Reading a descriptor preserves accessor identity and does not invoke the getter. |
| PO2 | `Object.prototype.hasOwnProperty` and `propertyIsEnumerable` can be captured and applied to a different receiver. `Object` accepts primitive receivers where the standard boxes them. `Reflect.getOwnPropertyDescriptor` requires an object. |
| PO3 | Implemented array methods can be read as stable prototype methods. An ordinary array and `Array.prototype` expose the same inherited method value. |
| PO4 | A symbol exposes its stored description through typed and dynamic property access. An absent description returns `undefined`. |
| PO5 | Files with `@ts-nocheck` can extend records with properties absent from the inferred type. An absent property reads as `undefined`, and later reads and writes use the runtime record. |

[ECMAScript 2024 object methods](https://262.ecma-international.org/15.0/#sec-object-objects)
