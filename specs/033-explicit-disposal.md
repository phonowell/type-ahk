# 033 · Explicit resource management

- `using` declarations register their resources as each initializer succeeds. A block disposes registered resources in reverse order on exit, including a return, throw or loop jump.
- Compiled classes can implement `[Symbol.dispose]()`. Null and undefined resources require no cleanup. A disposal error overrides a normal exit. If an error was already propagating, it is captured as the suppressed cause.
- [Spec 048](048-async-disposal.md) covers async disposal and resource lifetime across suspension.

| ID | Expected behavior |
| --- | --- |
| W1 | A Node and Windows fixture compares disposal order after return, loop continue and a later initializer throwing. |
| W2 | The same fixture checks nullish resources and propagation of a disposal error. |
