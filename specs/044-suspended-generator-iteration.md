# 044 · Suspension while consuming a generator

- An async function or a synchronous generator can suspend in a `for…of` loop that consumes a compiled generator. A direct await or yield can provide that generator.
- Continue keeps the iterator open. Break, return or a jump out of its loop invokes the iterator's return operation. A throwing loop body also closes it, then propagates the original exception. A throw from the iterator's next operation propagates directly.
- Closing an iterator after a break or return propagates a cleanup exception. A generator that yields while closing stays suspended at that yield.

| ID | Expected behavior |
| --- | --- |
| Q10 | A Windows fixture compares an async consumer that suspends, continues, breaks and throws, including generator cleanup that throws. |
| Z8 | The same fixture compares closing a suspended consumer and a producer that yields during cleanup. |
