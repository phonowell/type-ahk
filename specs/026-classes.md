# 026 · Classes and inheritance

- Module-level class declarations and class expressions used directly as module variable initializers or default exports support constructors, instance and static fields and methods, accessors, static blocks, and inheritance from an earlier compiled class. Construction calls the base constructor before derived initialization. Parameter properties are initialized at construction. Field initializers run in source order.
- Method overrides and base calls preserve the receiver. Public names retain TypeScript's case sensitivity. TypeScript access modifiers are compile-time only. Private identifiers use distinct stored fields per declaring class.
- Class index signatures are type declarations and emit no runtime member. Bracket access uses the compiled class's normal property lookup.
- `new` constructs a compiled class. `instanceof` uses its prototype hierarchy.
- A compiled class constructor observes the original constructor invoked by `new.target`. Nested arrows capture that value. A normal call to a function observes `undefined`.
- A `super()` expression evaluates the base constructor before derived fields and yields the receiver. A repeated expression-level call runs the base constructor and then throws `ReferenceError`.
- Classes can extend `Object` or have a null instance prototype. A default constructor for `extends null` throws `TypeError`. `Object()` and `new Object()` preserve object identity and box primitive values.
- Classes can extend `Function`, `String`, `Boolean`, `Number`, `Date`, `RegExp`, `Error` and `Array`. Their constructors initialize the corresponding built-in state before derived fields. Array subclasses use array storage and preserve holes and zero-based indexing. Function subclasses support an empty function body. RegExp subclasses accept an empty pattern or a compiled literal, which retains its original flags.
- Accessing an Array subclass through a dynamically typed reference uses array storage for indices and length and class lookup for declared members.
- A class that extends an unbound ambient class reports a runtime reference error when its heritage is evaluated.
- Class factories can extend a compiled class supplied through a structural or abstract constructor constraint. Instances retain the original base and each derived class in their prototype chain. A mixin can forward constructor arguments with `super(...args)`.
- [063 Runtime classes](063-runtime-classes.md) defines local class declarations and repeated class expressions.
- [064 Private member checks](064-private-members.md) defines private field, method and accessor membership.

| ID | Expected behavior |
| --- | --- |
| S1 | A Node and Windows fixture compares constructor and initializer order, virtual calls, and inherited fields and accessors. |
| S2 | The same fixture compares static initialization, static blocks, private fields, parameter properties, arrow methods and instance checks. |
| S3 | The fixture constructs an instance of a class expression and verifies its distinct local name and inherited constructor. |
| S4 | The runtime-classes fixture compares constructor argument forwarding, inherited fields and accessors, and instance checks through a generic mixin. |
| S5 | The fixture compares lexical `new.target`, `super()` expression values, repeated base calls, and Object construction. |
| S6 | The built-in-prototypes fixture compares derived construction, method overrides, inherited Error fields through a base-typed reference and sparse array storage with Node.js. |
| S7 | The same fixture reads and writes Array subclass fields through a dynamic reference, calls a method and checks field presence, sparse indices and own-property enumeration. |
