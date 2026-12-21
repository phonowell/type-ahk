# 063 · Runtime classes

Class expressions may be evaluated inside functions and loops, returned, or used as part of another expression. Local class declarations follow the same construction rules. Every evaluation creates its own class and prototype. Methods, accessors and initializers can capture the surrounding lexical bindings. A named class expression binds its own name to that evaluation's class.

Runtime classes support fields, constructor parameters, static methods and blocks, inheritance, and `instanceof`. The heritage expression runs once before static initialization. Module-level class declarations may also use a computed heritage expression. Derived constructors and methods resolve `super` against their defining class and invoke it with the current receiver. See [064 Private member checks](064-private-members.md), [065 Writes through super](065-super-writes.md) and [066 Computed class keys](066-computed-class-keys.md) for additional class operations.

Classes may extend intrinsic constructors such as `TypeError` and the `Intl` formatters, or constructor proxies. The class observes the superclass prototype when it is defined. Construction forwards the original `new.target` and preserves the superclass instance's internal state. An error constructor stores a supplied message and cause as nonenumerable own properties.

| ID | Expected behavior |
| --- | --- |
| RC1 | Repeated evaluations create distinct class and prototype identities, independent static state, and live captures. |
| RC2 | A differential fixture compares lazy heritage evaluation, constructor and field order, accessors, static initialization and inherited `super` calls. |
| RC3 | A local class and a class expression returned from a callback run through the CLI and offline compiler. |
| RC4 | A top-level derived class preserves the defining class and current receiver for `super` in async methods, generators, arrows, static fields, and static blocks. |
| RC5 | The built-in-prototypes fixture covers native error properties, Intl internal state, inherited methods, and observable constructor proxy traps. |

Optional super calls preserve the derived receiver and skip argument evaluation for nullish methods. Super writes respect prototype overrides and nonextensible receivers. A missing base throws only after evaluating the assignment value.

Class declarations bind their name immutably within the class body. Assignments there throw TypeError, while the outer declaration remains mutable.

Reading a named class expression as its own direct superclass throws ReferenceError while evaluating the heritage clause.

A class name captured in a heritage closure is initialized with the new class independently of later writes to the surrounding binding. A super call checks the current parent constructor after evaluating arguments, including after Object.setPrototypeOf.
