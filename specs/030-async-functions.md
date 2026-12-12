# 030 · Async functions and await

- Async functions run synchronously until they reach an await. Code after an await resumes from the AutoHotkey timer queue. Return fulfills the result, and a thrown or awaited rejection rejects it.
- Direct await expressions in a function body can stand alone or supply a declaration, assignment or return. Promise values produced by the compiler support `then`, `catch`, `Promise.resolve`, and `Promise.reject`.
- User-defined thenables follow [061 Thenable resolution](061-thenable-resolution.md).
- `new Promise(executor)` calls the executor synchronously and settles at most once. `Promise.all` consumes a synchronous iterable, preserves input order, and rejects on the first rejection. `finally` runs after fulfillment or rejection, waits for its returned value, and carries forward the original result unless cleanup throws or rejects.
- `Promise.allSettled` consumes a synchronous iterable and waits for every input. Results preserve input order and contain either `status: "fulfilled"` with `value` or `status: "rejected"` with `reason`. Empty input fulfills with an empty array.
- Await resumes its continuation in FIFO order. During startup, the Promise job queue begins draining after the synchronous entry code completes. AutoHotkey's timer resolution controls when the queue runs after that point. Direct awaits also work in blocks and in `if` conditions and branches. [Loop suspension](039-async-loops.md) and [exception handling](042-async-exception-regions.md) have separate acceptance cases.

| ID | Expected behavior |
| --- | --- |
| Q1 | A Windows fixture checks synchronous prefixes, two async functions resuming in order, and the value received after await. |
| Q2 | The same fixture checks returned promises, then callbacks, rejected awaits and catch recovery. |
| Q3 | The same fixture compares an awaited condition, a suspended branch, and both branches joining their following statements. |
| Q4 | An exception from a synchronous finally block rejects the promise after a return from its try block. |
| Q5 | A Windows fixture checks executor timing, ordered aggregation, and fulfillment and rejection across `finally`. |
