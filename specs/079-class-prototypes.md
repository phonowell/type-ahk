# 079 · Class prototype reflection

Compiled classes expose their instance prototype through `Class.prototype`. Each evaluated class has an independent prototype. `Object.getPrototypeOf` on an instance returns the class prototype, and on a derived constructor or its prototype returns the corresponding base constructor or base prototype.

`Object.hasOwn` distinguishes class fields initialized on the instance from methods and accessors declared on the prototype. Static properties belong to the declaring constructor and are inherited by derived constructors. Symbol keys follow the same rules.

| ID | Expected behavior |
| --- | --- |
| CP1 | A Windows differential fixture compares the prototype chains of top-level and locally evaluated classes and their instances. |
| CP2 | The fixture checks own and inherited fields, methods, accessors, static members and symbol keys. |
| CP3 | CLI and offline preview emit equivalent AHK for class prototype operations. |

[ECMAScript prototype and own-property queries](https://tc39.es/ecma262/multipage/fundamental-objects.html#sec-object.getprototypeof)
