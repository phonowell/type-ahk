# 119 · Construction and new.target

| ID | Expected behavior |
| --- | --- |
| CT1 | Ordinary source functions can be constructed. Construction creates a receiver with the constructor's prototype and uses an explicit object result when the function returns one. Invalid constructors in unchecked code reach the runtime constructor check and raise `TypeError`. |
| CT2 | `Reflect.construct` checks both constructors before reading the array-like argument list. It uses the supplied constructor as `new.target` and selects the prototype from that constructor. An explicit `undefined` third argument is rejected. |
| CT3 | `new.target` is visible to parameter defaults, the constructor body and nested arrows. A subsequent ordinary function call has its own `new.target` binding. |
| CT4 | Construction through a bound constructor prepends bound arguments, follows the bound target's prototype and preserves a distinct explicit `newTarget`. |
| CT5 | Subclasses of concrete typed arrays, binary storage, and keyed collections retain the intrinsic's internal storage. Their constructor and instance prototype chains reach the original intrinsic objects, including when the superclass is reached through a variable. |
| CT6 | `Reflect.construct` with one of these intrinsics and a compatible subclass uses the subclass prototype and the selected intrinsic's initializer. |
| CT7 | Derived constructors obtain their receiver from `super()`. Reading `this` before successful initialization and completing with `undefined` before initialization both raise ReferenceError. An explicit object result can replace the receiver. A derived constructor returning any other primitive raises TypeError. |
| CT8 | An ordinary constructible function can serve as a superclass. Its prototype is captured when defining the subclass, and `super()` forwards the derived `new.target`, arguments and explicit object result. |
| CT9 | A native typed array allocated with `Reflect.construct` can use an unrelated class as its new target. Prototype identity and `instanceof` follow the new target, and the typed array retains its indexed storage and internal slots. |

An explicit `newTarget` is supported for ordinary source functions, compatible generated classes and native-backed intrinsics that use the native class initializer. Remaining cross-representation allocation and dynamic function compilation are tracked in the runtime coverage inventory.

[ECMAScript 2024 Reflect.construct](https://262.ecma-international.org/15.0/#sec-reflect.construct)
