# 030 · Async functions and await

- Async functions run synchronously until they reach an await. Code after an await resumes from the AutoHotkey timer queue. Return fulfills the result, and a thrown or awaited rejection rejects it.
- Direct await expressions in a function body can stand alone or supply a declaration, assignment or return. Promise values produced by the compiler support `then`, `catch`, `Promise.resolve`, and `Promise.reject`.
- Await resumes its continuation in FIFO order. AutoHotkey's timer resolution controls when the queue starts draining. Direct awaits also work in blocks and in `if` conditions and branches. Exception handlers across suspension and awaits embedded in larger expressions require additional lowering. [Loop suspension](039-async-loops.md)

| ID | Expected behavior |
| --- | --- |
| Q1 | A Windows fixture checks synchronous prefixes, two async functions resuming in order, and the value received after await. |
| Q2 | The same fixture checks returned promises, then callbacks, rejected awaits and catch recovery. |
| Q3 | The same fixture compares an awaited condition, a suspended branch, and both branches joining their following statements. |
| Q4 | An exception from a synchronous finally block rejects the promise after a return from its try block. |
