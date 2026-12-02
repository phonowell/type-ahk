# 063 · Runtime classes

Class expressions may be evaluated inside functions and loops, returned, or used as part of another expression. Local class declarations follow the same construction rules. Every evaluation creates its own class and prototype. Methods, accessors and initializers can capture the surrounding lexical bindings. A named class expression binds its own name to that evaluation's class.

Runtime classes support fields, constructor parameters, static methods and blocks, inheritance, and `instanceof`. The heritage expression runs once before static initialization. Module-level class declarations may also use a computed heritage expression. Derived constructors and methods resolve `super` against their defining class and invoke it with the current receiver. See [064 Private member checks](064-private-members.md) and [065 Writes through super](065-super-writes.md) for additional class operations. Computed class keys beyond literal names remain reserved.

| ID | Expected behavior |
| --- | --- |
| RC1 | Repeated evaluations create distinct class and prototype identities, independent static state, and live captures. |
| RC2 | A differential fixture compares lazy heritage evaluation, constructor and field order, accessors, static initialization and inherited `super` calls. |
| RC3 | A local class and a class expression returned from a callback run through the CLI and offline compiler. |
