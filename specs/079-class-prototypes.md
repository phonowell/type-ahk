# 079 · Class prototype reflection

Compiled classes expose their instance prototype through `Class.prototype`. Each evaluated class has an independent prototype. `Object.getPrototypeOf` on an instance returns the class prototype, and on a derived constructor or its prototype returns the corresponding base constructor or base prototype.

`Object.hasOwn` distinguishes class fields initialized on the instance from methods and accessors declared on the prototype. Static properties belong to the declaring constructor and are inherited by derived constructors. Symbol keys follow the same rules.

| ID | Expected behavior |
| --- | --- |
| CP1 | A Windows differential fixture compares the prototype chains of top-level and locally evaluated classes and their instances. |
| CP2 | The fixture checks own and inherited fields, methods, accessors, static members and symbol keys. |
| CP3 | CLI and offline preview emit equivalent AHK for class prototype operations. |
| CP4 | A compiled class prototype has an own writable, nonenumerable and configurable `constructor` data property. A computed method named `constructor` replaces its value. Instances inherit that value, including when read through a dynamically typed receiver. An instance may shadow the property without changing its prototype. |
| CP5 | Own-key reflection includes class methods and accessors. Reading a method preserves its callable identity and data descriptor. Repeated accessor descriptor queries preserve function identity, and `Reflect.get` invokes an inherited getter with the supplied receiver. |
| CP6 | Compiled classes, their prototypes and their ordinary instances support own property definition and deletion. Descriptor changes apply to typed accesses, computed accesses and reflection. A setter sees the actual receiver, and an inherited nonwritable property prevents shadowing by assignment. |
| CP7 | Preventing extensions, sealing and freezing a compiled class or ordinary instance preserve the descriptor rules for its public properties. Private fields remain writable. Public field initializers also respect extensibility and configurability. |
| CP8 | Separate evaluations of the same class produce distinct method values. Instances created by the same class share its method values. |
| CP9 | Computed class definitions and member accesses apply JavaScript property-key conversion. Symbol results retain identity, and a computed null key uses the string `null`. |

[ECMAScript prototype and own-property queries](https://tc39.es/ecma262/multipage/fundamental-objects.html#sec-object.getprototypeof)
