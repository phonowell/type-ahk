# 026 · Classes and inheritance

- Module-level named class declarations support constructors, instance and static fields and methods, accessors, static blocks, and inheritance from an earlier compiled class. Construction calls the base constructor before derived initialization. Parameter properties are initialized at construction. Field initializers run in source order.
- Method overrides and base calls preserve the receiver. Public names retain TypeScript's case sensitivity. TypeScript access modifiers are compile-time only. Private identifiers use distinct stored fields per declaring class.
- `new` constructs a compiled class. `instanceof` uses its prototype hierarchy.

| ID | Expected behavior |
| --- | --- |
| S1 | A Node and Windows fixture compares constructor and initializer order, virtual calls, and inherited fields and accessors. |
| S2 | The same fixture compares static initialization, static blocks, private fields, parameter properties, arrow methods and instance checks. |
