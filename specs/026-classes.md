# 026 · Classes and inheritance

- Module-level class declarations and class expressions used directly as module variable initializers or default exports support constructors, instance and static fields and methods, accessors, static blocks, and inheritance from an earlier compiled class. Construction calls the base constructor before derived initialization. Parameter properties are initialized at construction. Field initializers run in source order.
- Method overrides and base calls preserve the receiver. Public names retain TypeScript's case sensitivity. TypeScript access modifiers are compile-time only. Private identifiers use distinct stored fields per declaring class.
- Class index signatures are type declarations and emit no runtime member. Bracket access uses the compiled class's normal property lookup.
- `new` constructs a compiled class. `instanceof` uses its prototype hierarchy.
- Class factories can extend a compiled class supplied through a structural or abstract constructor constraint. Instances retain the original base and each derived class in their prototype chain. A mixin can forward constructor arguments with `super(...args)`.
- [063 Runtime classes](063-runtime-classes.md) defines local class declarations and repeated class expressions.
- [064 Private member checks](064-private-members.md) defines private field, method and accessor membership.

| ID | Expected behavior |
| --- | --- |
| S1 | A Node and Windows fixture compares constructor and initializer order, virtual calls, and inherited fields and accessors. |
| S2 | The same fixture compares static initialization, static blocks, private fields, parameter properties, arrow methods and instance checks. |
| S3 | The fixture constructs an instance of a class expression and verifies its distinct local name and inherited constructor. |
| S4 | The runtime-classes fixture compares constructor argument forwarding, inherited fields and accessors, and instance checks through a generic mixin. |
