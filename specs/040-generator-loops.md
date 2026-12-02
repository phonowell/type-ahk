# 040 · Generator suspension in synchronous loop forms

- Synchronous generators can yield in the bodies of `for`, `while` and `do…while`, including inside branches and nested loops.
- A direct yield can supply a loop condition or a `for` initializer, or occur in the `for` increment. The generator uses the value sent by the next call to resume the suspended operation.
- Local values remain available after resuming. Break, continue and return follow JavaScript control flow, including labeled jumps. Delegation through `yield*` works inside a loop.

| ID | Expected behavior |
| --- | --- |
| Z3 | A Windows fixture compares yields, sent values, loop conditions, labeled jumps and delegation with Node.js. |
| Z4 | A generator can complete 20,000 iterations between yields while an independently suspended iterator retains its own local values. |
