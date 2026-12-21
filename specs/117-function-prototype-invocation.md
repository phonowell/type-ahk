# 117 · Function prototype invocation

| ID | Expected behavior |
| --- | --- |
| FPI1 | `Function.prototype` is callable and returns `undefined`. Its `call`, `apply`, `bind` and `toString` properties expose stable function values with their standard names, lengths and descriptors. |
| FPI2 | `call` and `apply` pass the supplied receiver. `apply` reads array-like arguments by index, fills missing entries with `undefined`, and treats a nullish argument list as empty. |
| FPI3 | Binding an intrinsic or supported source function captures its receiver and leading arguments. Binding a supported class or intrinsic constructor also allows construction through the bound value. |
| FPI4 | `instanceof` invokes a callable `Symbol.hasInstance` with the right operand as receiver. The default method follows prototype links and forwards bound functions to their targets. Its own property on `Function.prototype` is non-writable, non-enumerable and non-configurable. |
| FPI5 | The `caller` and `arguments` accessors on `Function.prototype` and strict `arguments.callee` share `%ThrowTypeError%`. Extracted class methods preserve source text for `Function.prototype.toString`. |
| FPI6 | Binding reads the prototype before the own length and name. Inherited lengths contribute zero. Numeric lengths truncate before subtracting bound arguments. Function stringification rejects a non-callable proxy. |
| FPI6 | An ordinary dense argument array may be copied directly. Sparse arguments and accessor slots retain ordered lookup and default values. |

Runtime function source compilation, the complete reflection of source function names and arities, and remaining function prototype properties are tracked in the runtime coverage inventory.

[ECMAScript 2024 function prototype](https://262.ecma-international.org/15.0/#sec-properties-of-the-function-prototype-object)

Writes through callable objects respect inherited accessors and nonwritable properties, including the throwing setters for caller and arguments.

Static dot assignments and computed writes to class constructors honor inherited Function.prototype setters, including restricted caller and arguments.
