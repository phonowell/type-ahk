# 064 · Private member checks

Private fields, methods and accessors belong to the class created by a particular evaluation. Code inside that class can test membership with `#name in value`. Membership is independent of the public prototype chain. A derived instance carries the private elements initialized by its base constructors. A derived class has no inherited static private elements.

Private instance methods and accessors are available before the field initializers run. Each private field becomes available after its initializer completes. Static elements follow the corresponding order during class evaluation. A private read, call or write on an incompatible receiver throws a type error. Membership tests on primitive values also throw a type error.

| ID | Expected behavior |
| --- | --- |
| PM1 | A differential fixture compares private fields, methods and accessors during construction, including inherited instance elements and static membership. |
| PM2 | Repeated class evaluations have distinct private elements. Cross-class membership, reads and writes are checked, and rejected writes preserve the evaluation order of the right-hand side. |

[ECMAScript private element operations](https://tc39.es/ecma262/multipage/abstract-operations.html#sec-privateelementfind)
