# 064 · Private member checks

Private fields, methods and accessors belong to the class created by a particular evaluation. Code inside that class can test membership with `#name in value`. Membership is independent of the public prototype chain. A derived instance carries the private elements initialized by its base constructors. A derived class has no inherited static private elements.

Private instance methods and accessors are available before the field initializers run. Each private field becomes available after its initializer completes. Static elements follow the corresponding order during class evaluation. A private read, call or write on an incompatible receiver throws a type error. Membership tests on primitive values also throw a type error. Installing the same private element twice on one object throws a type error, as does writing to a private method or a getter-only accessor.

| ID | Expected behavior |
| --- | --- |
| PM1 | A differential fixture compares private fields, methods and accessors during construction, including inherited instance elements and static membership. |
| PM2 | Repeated class evaluations have distinct private elements. Cross-class membership, reads and writes are checked, and rejected writes preserve the evaluation order of the right-hand side. |
| PM3 | The differential fixture checks that assigning to a private method or getter-only accessor rejects with TypeError, and that reinitializing a private element on the same object rejects with TypeError. |
| PM4 | Compound and logical writes to private methods and getter-only accessors reject with TypeError after the right-hand side is evaluated, while a short-circuited logical assignment returns the same method function object as a plain read. |

[ECMAScript private element operations](https://tc39.es/ecma262/multipage/abstract-operations.html#sec-privateelementfind)

When a superclass returns a replacement object, private getters and methods of the derived class are installed on that receiver even when its own prototype chain does not expose the derived members.
