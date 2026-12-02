# 043 · Generator completion across yield

- Synchronous generators can yield in a try body, catch clause or finally block.
- Calling `throw(value)` on a suspended generator throws at its current yield. Calling `return(value)` starts unwinding from the same point and runs the active finally blocks. A finally block can yield before completing the pending return or throw.
- `yield*` forwards sent values, throws and returns to compiled generators. When delegating to arrays, a throw raises a TypeError at the delegation point and a return unwinds the outer generator. Breaking out of a synchronous `for…of` closes a compiled generator.
- Calling `return` or `throw` before the first `next` skips the generator body. An unhandled exception completes the generator.

| ID | Expected behavior |
| --- | --- |
| Z6 | A Windows fixture compares catch recovery, interrupted cleanup, nested finally order and generator closure with Node.js. |
| Z7 | The same fixture compares delegated throw and return, array delegation, and early loop exit. |
