# 031 · Synchronous generators

- Generator functions defer their body until the first `next()`. Each direct `yield` pauses execution and each subsequent `next(value)` supplies the yield result. A generator has independent local state per invocation.
- Direct yields can stand alone or supply a declaration, assignment or return. `yield*` delegates to synchronous iterables and forwards unfinished result objects without reading their value. A completed generator returns a completed result on later calls.
- Delegation and for-of validate runtime iterator methods even when the source type lacks a declared protocol. Operand evaluation errors propagate before iterator acquisition.
- Generator objects expose `next`, `return`, `throw` and the iterator method through dynamic property access. Borrowed request methods require a synchronous generator receiver.
- A compiled generator can be consumed by `for…of`. The loop closes it when execution leaves the loop. [Spec 040](040-generator-loops.md) covers suspension in branches and synchronous loop forms. [Spec 043](043-generator-exception-regions.md) covers suspended exception handlers and generator closure.
- [Spec 047](047-async-generators.md) covers async generators and for-await iteration.
- Computed names of object literal methods and accessors can suspend in the enclosing generator. The supplied key is evaluated before the method or accessor is installed.

| ID | Expected behavior |
| --- | --- |
| Z1 | A Node and Windows fixture compares deferred execution, independent instances, sent values and results after completion. |
| Z2 | The same fixture compares delegated yields and closing a generator when a loop breaks. |
| Z11 | The same fixture supplies keys to an object method and getter across consecutive yields. |
| Z12 | Reassigning a named generator expression's self-binding in strict code evaluates the right-hand side and then throws TypeError. |

The shared sync and async generator prototypes have a non-writable, configurable constructor pointing to the respective generator function prototype.
